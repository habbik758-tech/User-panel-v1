import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import { createServer as createHttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AnnouncementItem,
  AppControlSettings,
  AppLanguage,
  AppNotification,
  AuditLogEntry,
  BannerItem,
  DepositRequest,
  FeedbackEntry,
  LeaderboardEntry,
  MatchResultRow,
  MatchStatEntry,
  PromoCodeItem,
  PromoSubmission,
  ReferralRecord,
  SupportTicket,
  TournamentCategory,
  TournamentMatch,
  UserProfile,
  UserRole,
  WalletTransaction,
  WithdrawalRequest,
  WithdrawalTicker,
} from './src/types.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
  isDemoAccount?: boolean;
}

interface AuthSession {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
}

interface DatabaseState {
  users: StoredUser[];
  sessions?: AuthSession[];
  sessionSecret?: string;
  appSettings?: AppControlSettings;
  categories: TournamentCategory[];
  matches: TournamentMatch[];
  transactions: WalletTransaction[];
  deposits?: DepositRequest[];
  withdrawals?: WithdrawalRequest[];
  leaderboard: LeaderboardEntry[];
  matchStats: MatchStatEntry[];
  feedbacks: FeedbackEntry[];
  recentWithdrawals: WithdrawalTicker[];
  announcements: AnnouncementItem[];
  banners?: BannerItem[];
  notifications?: AppNotification[];
  promoSubmissions: PromoSubmission[];
  promoCodes?: PromoCodeItem[];
  referrals?: ReferralRecord[];
  tickets?: SupportTicket[];
  auditLogs?: AuditLogEntry[];
}

const DEFAULT_ABOUT_BODY =
  "ZoneX Arena is a dynamic leader in the eSports arena, specializing in top-tier tournaments for popular games like Free Fire and BGMI. We are committed to creating an unparalleled competitive environment where gamers of all levels can challenge themselves and connect with others. Our platform ensures smooth tournament execution with real-time updates, fair play, and robust support. We take pride in offering engaging and well-organized events that celebrate skill and strategy. By leveraging advanced technology and a passion for gaming, ZoneX Arena is dedicated to pushing the boundaries of what's possible in the eSports world. Join us to experience the thrill of competition and be part of a thriving gaming community.";

const DEFAULT_TERMS_SECTIONS: string[] = [
  'Acceptance of Terms: By using ZoneX Arena, you agree to comply with and be bound by these Terms and Conditions. If you do not agree with any part of these terms, please do not use the application.',
  'Eligibility: Users must be at least 13 years old to participate in tournaments. Users under 18 must have parental consent.',
  'Account Security: You are responsible for maintaining the confidentiality of your account information and for all activities that occur under your account. Notify us immediately of any unauthorized use.',
  'Tournament Rules: All participants must follow the specific rules and guidelines set for each tournament. Violations may result in disqualification.',
  'Content Ownership: ZoneX Arena reserves the right to use and display user-generated content for promotional purposes.',
  "Deposits & Financial Responsibility: All deposits made on ZoneX Arena are done at the user's own discretion after evaluating their own potential profit or loss. Deposits are non-refundable under any circumstances. ZoneX Arena holds no responsibility for a user's financial decisions, deposit amounts, or outcomes resulting from gameplay.",
  'Prohibited Activities: Users must not engage in cheating, exploiting bugs, or any activities that may harm the integrity of the tournament or the application.',
  'Liability: ZoneX Arena is not responsible for any loss or damage resulting from the use of the application or participation in tournaments.',
  'Changes to Terms: We may update these terms from time to time. Continued use of the application constitutes acceptance of any changes.',
  'Contact Information: For any questions or concerns, please reach out via the official Customer Support channels inside ZoneX Arena.',
];

const DEFAULT_APP_SETTINGS: AppControlSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    'ZoneX Arena servers are upgrading for smoother tournaments. Please check back shortly!',
  registrationsEnabled: true,
  guestLoginEnabled: true,
  minWithdrawal: 20,
  maxWithdrawal: 50000,
  minAddCoins: 10,
  maxAddCoins: 10000,
  coinsPerRupee: 1,
  coinPackages: [10, 20, 50, 100, 200, 500, 1000],
  merchantUpiId: 'chhatishx21@fam',
  upiLabel: 'ZoneX Arena UPI',
  customQrUrl: '',
  upiInstructions:
    'Scan or pay via any UPI app, then enter your 12-digit UTR / Transaction ID and optional screenshot for verification.',
  supportEmail: 'contactontelegramonly@xyz.com',
  supportTelegram: 'https://t.me/+917854967349',
  supportAddress: 'REPLY TIME ONLY 10AM - 10PM FIX !! ⚡ · INDIAN ESPORTS COMMUNITY',
  supportHours: "10AM - 10PM • SO DON'T SPAM MESSAGE JUST WAIT FOR OUR REPLY ⚡",
  referralEnabled: true,
  referralFriendBonus: 10,
  referralOwnerBonus: 15,
  referralRewardTrigger: 'FIRST_JOIN',
  maxReferralsPerUser: 50,
  referralHeadline: 'INVITE YOUR FRIENDS AND WIN BONUS COINS WHEN THEY JOIN!',
  referralSubheadline: 'अपने दोस्तों को आमंत्रित करें और हर वैध रेफ़रल पर बोनस कॉइन कमाएं।',
  promoChallengeEnabled: true,
  promoChallengeReward: 250,
  aboutContent: {
    headline: 'About ZoneX Arena',
    body: DEFAULT_ABOUT_BODY,
  },
  termsContent: {
    lastUpdated: '2026-12-08',
    sections: DEFAULT_TERMS_SECTIONS,
  },
  leaderboardConfig: {
    enabled: true,
    sortBy: 'winnings',
    seasonLabel: 'Season 1',
  },
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'skillclash-db.json');
const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;

function computeTotalBalance(user: StoredUser): number {
  return Number(
    ((user.depositedBalance || 0) + (user.winningBalance || 0) + (user.bonusBalance || 0)).toFixed(2),
  );
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  if (!db.sessionSecret) {
    db.sessionSecret = crypto.randomBytes(32).toString('hex');
    saveDatabase();
  }
  return db.sessionSecret;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (computed.length !== target.length) return false;
  return crypto.timingSafeEqual(computed, target);
}

function createToken(userId: string): string {
  const sessionId = crypto.randomUUID();
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  if (!Array.isArray(db.sessions)) {
    db.sessions = [];
  }
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.sessions.push({
    id: sessionId,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt,
  });
  saveDatabase();

  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      jti: sessionId,
      iat: now,
      exp: expiresAt,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function parseVerifiedToken(token: string): { userId: string; sessionId: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!decoded.sub || !decoded.jti || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    const activeSession = (db.sessions || []).find(
      (s) => s.id === decoded.jti && s.userId === decoded.sub && s.expiresAt > Date.now(),
    );
    if (!activeSession) {
      return null;
    }
    return { userId: decoded.sub, sessionId: decoded.jti };
  } catch {
    return null;
  }
}

function verifyToken(token: string): string | null {
  return parseVerifiedToken(token)?.userId ?? null;
}

function revokeSessionByToken(token: string): void {
  const parsed = parseVerifiedToken(token);
  if (!parsed || !Array.isArray(db.sessions)) return;
  const next = db.sessions.filter((s) => s.id !== parsed.sessionId);
  if (next.length !== db.sessions.length) {
    db.sessions = next;
    saveDatabase();
  }
}

function findUserByIdentifier(identifier: string): StoredUser | undefined {
  const trimmed = identifier.trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, '');
  const digitsNoZero = digits.replace(/^0+/, '');
  return db.users.find((u) => {
    if (u.username.trim().toLowerCase() === lower) return true;
    if (u.email && u.email.trim().toLowerCase() === lower) return true;
    if (digits.length >= 7 && u.mobile) {
      const userDigits = u.mobile.replace(/\D/g, '');
      const userDigitsNoZero = userDigits.replace(/^0+/, '');
      const fullUserDigits = `${(u.countryCode || '').replace(/\D/g, '')}${userDigitsNoZero}`;
      if (
        userDigits === digits ||
        (digitsNoZero.length >= 7 && userDigitsNoZero === digitsNoZero) ||
        fullUserDigits === digits
      ) {
        return true;
      }
    }
    return false;
  });
}

function isValidImageDataUrl(val: string, maxLen = 380_000): boolean {
  if (val.length > maxLen) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val);
}

function getActiveSettings(): AppControlSettings {
  const saved = db.appSettings || ({} as Partial<AppControlSettings>);
  return {
    ...DEFAULT_APP_SETTINGS,
    ...saved,
    aboutContent: {
      ...DEFAULT_APP_SETTINGS.aboutContent!,
      ...(saved.aboutContent || {}),
    },
    termsContent: {
      ...DEFAULT_APP_SETTINGS.termsContent!,
      ...(saved.termsContent || {}),
      sections:
        Array.isArray(saved.termsContent?.sections) && saved.termsContent.sections.length > 0
          ? saved.termsContent.sections
          : DEFAULT_TERMS_SECTIONS,
    },
    leaderboardConfig: {
      ...DEFAULT_APP_SETTINGS.leaderboardConfig!,
      ...(saved.leaderboardConfig || {}),
    },
  };
}

function appendAuditLog(
  actor: { uid: string; role: UserRole | 'system' },
  action: string,
  summary: string,
  targetCollection?: string,
  targetId?: string,
  severity: 'info' | 'warn' | 'critical' = 'info',
): void {
  if (!Array.isArray(db.auditLogs)) {
    db.auditLogs = [];
  }
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorUid: actor.uid,
    actorRole: actor.role,
    action,
    targetCollection,
    targetId,
    summary,
    severity,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 500);
}

function computeUserWinRate(user: StoredUser): number {
  const userStats = db.matchStats.filter((s) => s.userId === user.id);
  const wonFromStats = userStats.filter((s) => Number(s.won) > 0).length;

  let wonFromResults = 0;
  let participatedInResults = 0;
  for (const match of db.matches) {
    if (match.status !== 'RESULTS' || !Array.isArray(match.results) || match.results.length === 0) {
      continue;
    }
    const joinedEntry = match.joinedUsers.find((j) => j.userId === user.id);
    if (!joinedEntry) continue;

    participatedInResults += 1;
    const matchAliases = new Set(
      [joinedEntry.inGameName, user.username, user.savedGameName]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().toLowerCase()),
    );
    const userRows = match.results.filter((r) =>
      matchAliases.has((r.playerName || '').trim().toLowerCase()),
    );
    if (userRows.some((r) => Number(r.winning) > 0 || r.rank === 1)) {
      wonFromResults += 1;
    }
  }

  const totalMatches = Math.max(user.matchesPlayed || 0, userStats.length, participatedInResults);
  if (totalMatches <= 0) return 0;

  let wonMatches = Math.max(wonFromStats, wonFromResults);
  if (wonMatches === 0 && (user.amountWon || 0) > 0) {
    if (typeof user.winRate === 'number' && user.winRate > 0) {
      return Math.min(100, Math.max(0, Math.round(user.winRate)));
    }
    wonMatches = 1;
  }

  return Math.min(100, Math.max(0, Math.round((wonMatches / totalMatches) * 100)));
}

function computeUserTotalKills(user: StoredUser): number {
  let killsFromResults = 0;
  for (const match of db.matches) {
    if (match.status !== 'RESULTS' || !Array.isArray(match.results) || match.results.length === 0) {
      continue;
    }
    const joinedEntry = match.joinedUsers.find((j) => j.userId === user.id);
    if (!joinedEntry) continue;

    const matchAliases = new Set(
      [joinedEntry.inGameName, user.username, user.savedGameName]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().toLowerCase()),
    );
    for (const r of match.results) {
      if (matchAliases.has((r.playerName || '').trim().toLowerCase())) {
        killsFromResults += Math.max(0, Math.round(Number(r.kills) || 0));
      }
    }
  }
  return Math.max(user.totalKilled || 0, killsFromResults);
}

function syncLeaderboardWithUsers(): void {
  for (const u of db.users) {
    u.totalKilled = computeUserTotalKills(u);
    u.winRate = computeUserWinRate(u);
    if (u.status === 'Banned') continue;
    const tier =
      u.amountWon >= 2400
        ? 'Grandmaster'
        : u.amountWon >= 2200
          ? 'Heroic'
          : u.amountWon >= 2000
            ? 'Diamond'
            : u.amountWon >= 500
              ? 'Platinum'
              : 'Contender';

    if (u.matchesPlayed > 0 || u.totalKilled > 0 || u.amountWon > 0) {
      u.rankTitle = tier;
      u.level = Math.max(1, 1 + Math.floor(u.matchesPlayed / 5));
      const existing = db.leaderboard.find(
        (e) =>
          e.username.toLowerCase() === u.username.toLowerCase() ||
          (e.playerUid && u.playerUid && e.playerUid === u.playerUid),
      );
      if (existing) {
        existing.matches = Math.max(existing.matches, u.matchesPlayed);
        existing.kills = Math.max(existing.kills, u.totalKilled);
        existing.winnings = Math.max(existing.winnings, Math.round(u.amountWon));
        existing.playerUid = u.playerUid;
        existing.gameId = u.savedGameName || existing.gameId || u.username;
        existing.tier = tier;
        existing.avatarUrl = u.avatarUrl || existing.avatarUrl;
      } else {
        db.leaderboard.push({
          rank: db.leaderboard.length + 1,
          username: u.username,
          playerUid: u.playerUid,
          gameId: u.savedGameName || u.username,
          matches: u.matchesPlayed,
          kills: u.totalKilled,
          winnings: Math.round(u.amountWon),
          tier,
          avatarUrl: u.avatarUrl,
        });
      }
    }
  }
  const sortBy = db?.appSettings?.leaderboardConfig?.sortBy || 'winnings';
  db.leaderboard.sort((a, b) => {
    if (sortBy === 'kills') {
      return b.kills - a.kills || b.winnings - a.winnings || b.matches - a.matches;
    }
    if (sortBy === 'matches') {
      return b.matches - a.matches || b.winnings - a.winnings || b.kills - a.kills;
    }
    return b.winnings - a.winnings || b.kills - a.kills || b.matches - a.matches;
  });
  db.leaderboard = db.leaderboard.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

function sanitizeUser(user: StoredUser): UserProfile {
  const userStatCount = db.matchStats.filter((s) => s.userId === user.id).length;
  if (userStatCount > (user.matchesPlayed || 0)) {
    user.matchesPlayed = userStatCount;
  }
  user.totalKilled = computeUserTotalKills(user);
  user.winRate = computeUserWinRate(user);
  const { passwordHash: _ph, passwordSalt: _ps, isDemoAccount: _demo, playerUid: _puid, ...safe } = user;
  return safe;
}

function seedInitialState(): DatabaseState {
  const demoSalt = crypto.randomBytes(16).toString('hex');
  const demoUser: StoredUser = {
    id: 'user-chhatish',
    role: 'player',
    status: 'Active',
    firstName: 'Chhatish',
    lastName: 'Gamer',
    username: 'chhatish.ff',
    countryCode: '+91',
    mobile: '9876543210',
    email: 'chhatish@zonexarena.gg',
    referralCode: '',
    myReferralCode: 'ZXCHH91',
    rankTitle: 'Contender',
    level: 1,
    balance: 0,
    depositedBalance: 0,
    winningBalance: 0,
    bonusBalance: 0,
    coins: 0,
    payoutsCount: 0,
    totalWithdrawals: 0,
    matchesPlayed: 0,
    totalKilled: 0,
    amountWon: 0,
    winRate: 0,
    darkMode: false,
    language: 'en',
    dateOfBirth: '',
    gender: 'Male',
    avatarPreset: 'emblem',
    savedGameName: 'ChhatishFF',
    savedGameUid: '',
    referredCount: 0,
    referralEarnings: 0,
    passwordSalt: demoSalt,
    passwordHash: hashPassword(crypto.randomBytes(16).toString('hex'), demoSalt),
    isDemoAccount: true,
  };

  const categories: TournamentCategory[] = [
    {
      id: 'cat-battle-royale',
      slug: 'battle-royale',
      title: 'BATTLE ROYALE',
      shortTag: '48 Players · Full Map',
      accentGradient: 'from-amber-500/80 via-orange-600/60 to-zinc-950',
      artVariant: 'battle',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-ff-survival',
      slug: 'ff-survival',
      title: 'FF SURVIVAL',
      shortTag: 'Last Man Standing',
      accentGradient: 'from-cyan-500/80 via-blue-700/60 to-zinc-950',
      artVariant: 'yellow',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-cs-lw-1v1',
      slug: 'cs-lw-1v1',
      title: 'CS/LW 1V1',
      shortTag: '1v1 Custom Room',
      accentGradient: 'from-zinc-600/80 via-neutral-800/60 to-black',
      artVariant: 'headshot',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-cs-lw-2v2',
      slug: 'cs-lw-2v2',
      title: 'CS/LW 2V2',
      shortTag: 'Duo Clash Squad',
      accentGradient: 'from-sky-500/80 via-indigo-800/60 to-zinc-950',
      artVariant: 'headshot',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-10-only',
      slug: '10-only',
      title: '₹10 ONLY',
      shortTag: 'Quick ₹10 Entry',
      accentGradient: 'from-emerald-500/80 via-teal-800/60 to-zinc-950',
      artVariant: 'yellow',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-free-match',
      slug: 'free-match',
      title: 'FREE MATCH',
      shortTag: '₹0 Entry · Win Coins',
      accentGradient: 'from-sky-400/80 via-cyan-800/60 to-zinc-950',
      artVariant: 'battle',
      badgeLabel: 'FREE FIRE INDIA',
    },
    {
      id: 'cat-pvt-contest',
      slug: 'pvt-contest',
      title: 'PVT CONTEST',
      shortTag: 'Custom Friend Rooms',
      accentGradient: 'from-sky-500/80 via-slate-800/70 to-black',
      artVariant: 'headshot',
      badgeLabel: 'FREE FIRE INDIA',
      isPrivateContest: true,
    },
  ];

  const matches: TournamentMatch[] = [
    {
      id: 'match-br-101',
      categoryId: 'cat-battle-royale',
      title: 'SOLO – Per Kill + Top Prize | Ryden BAN',
      mode: 'Har Players Ki Choice – Fast Withdrawal',
      map: 'Bermuda',
      teamType: 'Solo',
      entryFee: 7,
      prizePool: 310,
      perKill: 6,
      maxSlots: 48,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Today · 09:30 PM',
      status: 'UPCOMING',
      roomId: '88410294',
      roomPassword: 'SC48',
      joinedUsers: [],
    },
    {
      id: 'match-cs-1v1',
      categoryId: 'cat-cs-lw-1v1',
      title: 'CS / LW 1v1 Desert Eagle #402',
      mode: 'Clash Squad · 1v1',
      map: 'Clash Arena',
      teamType: '1v1',
      entryFee: 10,
      prizePool: 18,
      perKill: 0,
      maxSlots: 2,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Today · 09:40 PM',
      status: 'UPCOMING',
      roomId: '61904412',
      roomPassword: 'DEAG',
      joinedUsers: [],
    },
    {
      id: 'match-free-001',
      categoryId: 'cat-free-match',
      title: 'Free Match Practice Arena #1001',
      mode: 'Free Entry · Win Coins',
      map: 'Bermuda',
      teamType: 'Solo',
      entryFee: 0,
      prizePool: 100,
      perKill: 2,
      maxSlots: 48,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Today · 09:55 PM',
      status: 'UPCOMING',
      roomId: '10293847',
      roomPassword: 'FREE',
      joinedUsers: [],
    },
    {
      id: 'match-pvt-01',
      categoryId: 'cat-pvt-contest',
      title: 'Private 1v1 Duel Room #PVT1',
      mode: 'Private Contest · FairPlay ON',
      map: 'Iron Cage',
      teamType: '1v1',
      entryFee: 10,
      prizePool: 18,
      perKill: 0,
      maxSlots: 2,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Open Now',
      status: 'UPCOMING',
      roomId: '45019283',
      roomPassword: 'PVT9',
      isPrivate: true,
      inviteCode: 'ZX-PVT99',
      hostUsername: 'devilyt',
      joinedUsers: [],
    },
  ];

  const leaderboard: LeaderboardEntry[] = [
    { rank: 1, username: '@stormff', gameId: 'STORM•FF', matches: 96, kills: 342, winnings: 2812, tier: 'Grandmaster' },
    { rank: 2, username: 'rajib_boy_gamee', gameId: 'RAJIB•OP', matches: 84, kills: 298, winnings: 2441, tier: 'Grandmaster' },
    { rank: 3, username: 'flexerxi', gameId: 'FLEXER•XI', matches: 79, kills: 271, winnings: 2386, tier: 'Heroic' },
    { rank: 4, username: 'ironman11', gameId: 'IRON•11', matches: 72, kills: 249, winnings: 2302, tier: 'Heroic' },
    { rank: 5, username: 'JERRYff..', gameId: 'JERRY•YT', matches: 69, kills: 241, winnings: 2287, tier: 'Heroic' },
  ];

  const feedbacks: FeedbackEntry[] = [
    {
      id: 'fb-1',
      username: 'GamingGuru',
      rating: 4,
      comment: 'Good platform and clean rooms!',
      createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
    },
    {
      id: 'fb-2',
      username: 'devilyt',
      rating: 5,
      comment: 'Instant UPI withdrawal & clean 1v1 custom rooms!',
      createdAt: new Date(Date.now() - 3600 * 1000 * 14).toISOString(),
    },
  ];

  const recentWithdrawals: WithdrawalTicker[] = [
    { id: 'wd-1', username: 'devilyt', amount: 250, verified: true, timeAgo: '2m ago' },
    { id: 'wd-2', username: 'raistar.sc', amount: 180, verified: true, timeAgo: '14m ago' },
    { id: 'wd-3', username: 'ankush_ff', amount: 120, verified: true, timeAgo: '29m ago' },
  ];

  const announcements: AnnouncementItem[] = [
    {
      id: 'ann-1',
      title: 'Follow The Rules → Enjoy Fair Gameplay ♦ ZoneX Arena = Safe, Secure & Trusted ♦',
      body: '100% FairPlay anti-hack monitoring is active across all Battle Royale, Lone Wolf & Clash Squad rooms. Instant UPI payouts processed daily.',
      date: '2026-12-07',
      pinned: true,
    },
    {
      id: 'ann-2',
      title: 'Create & Earn ₹250 YT Shorts Challenge',
      body: 'Upload your ZoneX Arena gameplay or highlight clip on YouTube Shorts. Hit 5,000+ views and submit your link in the More tab to claim ₹250!',
      date: '2026-12-06',
    },
  ];

  const banners: BannerItem[] = [
    {
      id: 'ban-featured-br',
      imageUrl: '/src/assets/images/tourney_battle_art_1795319703104.jpg',
      badgeText: 'FEATURED MATCH',
      title: 'BERMUDA SOLO MEGA POOL',
      subtitle: 'Entry ₹7 · Per Kill ₹6 · Tap to jump right into the lobby',
      targetMatchId: 'match-br-101',
      active: true,
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-welcome',
      title: 'Welcome to ZoneX Arena!',
      body: 'Join daily Battle Royale & Clash Squad tournaments. Room ID & Password unlock 10 mins before start.',
      targetUserId: 'ALL',
      createdAt: new Date().toISOString(),
    },
  ];

  return {
    users: [demoUser],
    sessions: [],
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    appSettings: { ...DEFAULT_APP_SETTINGS },
    categories,
    matches,
    transactions: [],
    deposits: [],
    withdrawals: [],
    leaderboard,
    matchStats: [],
    feedbacks,
    recentWithdrawals,
    announcements,
    banners,
    notifications,
    promoSubmissions: [],
    promoCodes: [],
    referrals: [],
    tickets: [],
    auditLogs: [],
  };
}

function loadDatabase(): DatabaseState {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = seedInitialState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    const seed = seedInitialState();
    const brandRegex = /SkillClash|SkillBattle/g;

    parsed.users = (parsed.users || []).map((u) => ({
      ...u,
      status: u.status === 'Banned' ? 'Banned' : 'Active',
      role: u.role === 'super_admin' ? 'super_admin' : u.role === 'admin' ? 'admin' : 'player',
      depositedBalance: Number(u.depositedBalance || 0),
      winningBalance: Number(u.winningBalance || 0),
      bonusBalance: Number(u.bonusBalance || 0),
      coins: Number(u.coins || 0),
      payoutsCount: Number(u.payoutsCount || 0),
      totalWithdrawals: Number(u.totalWithdrawals || 0),
      balance: computeTotalBalance(u),
    }));

    parsed.categories = (parsed.categories?.length ? parsed.categories : seed.categories).map((c) =>
      c.id === 'cat-giveaway-sc' ? { ...c, title: 'GIVEAWAY X ZX', slug: 'giveaway-x-zx' } : c,
    );
    parsed.matches = (parsed.matches?.length ? parsed.matches : seed.matches).map((m) => ({
      ...m,
      title: m.title.replace(brandRegex, 'ZoneX Arena'),
      inviteCode: m.inviteCode === 'SC-PVT99' ? 'ZX-PVT99' : m.inviteCode,
      joinedUsers: Array.isArray(m.joinedUsers) ? m.joinedUsers : [],
    }));
    parsed.leaderboard = parsed.leaderboard?.length ? parsed.leaderboard : seed.leaderboard;
    parsed.matchStats = Array.isArray(parsed.matchStats) ? parsed.matchStats : [];
    parsed.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    parsed.deposits = Array.isArray(parsed.deposits) ? parsed.deposits : [];
    parsed.withdrawals = Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [];
    parsed.feedbacks = parsed.feedbacks?.length ? parsed.feedbacks : seed.feedbacks;
    parsed.recentWithdrawals = parsed.recentWithdrawals?.length
      ? parsed.recentWithdrawals
      : seed.recentWithdrawals;
    parsed.announcements = (parsed.announcements?.length ? parsed.announcements : seed.announcements).map(
      (a) => ({
        ...a,
        title: a.title.replace(brandRegex, 'ZoneX Arena'),
        body: a.body.replace(brandRegex, 'ZoneX Arena'),
      }),
    );
    parsed.banners = (parsed.banners?.length ? parsed.banners : seed.banners || []).map((b) =>
      b.imageUrl?.startsWith('/assets/images/')
        ? { ...b, imageUrl: b.imageUrl.replace('/assets/images/', '/src/assets/images/') }
        : b,
    );
    parsed.notifications = (parsed.notifications?.length
      ? parsed.notifications
      : seed.notifications || []
    ).map((n) => ({
      ...n,
      title: n.title.replace(brandRegex, 'ZoneX Arena'),
      body: n.body.replace(brandRegex, 'ZoneX Arena'),
    }));
    parsed.promoSubmissions = Array.isArray(parsed.promoSubmissions) ? parsed.promoSubmissions : [];
    parsed.promoCodes = Array.isArray(parsed.promoCodes) ? parsed.promoCodes : [];
    parsed.referrals = Array.isArray(parsed.referrals) ? parsed.referrals : [];
    parsed.tickets = Array.isArray(parsed.tickets) ? parsed.tickets : [];
    parsed.auditLogs = Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [];
    parsed.sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter((s) => s && typeof s.expiresAt === 'number' && s.expiresAt > Date.now())
      : [];
    const savedSettings = parsed.appSettings || ({} as Partial<AppControlSettings>);
    parsed.appSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...savedSettings,
      aboutContent: {
        ...DEFAULT_APP_SETTINGS.aboutContent!,
        ...(savedSettings.aboutContent || {}),
      },
      termsContent: {
        ...DEFAULT_APP_SETTINGS.termsContent!,
        ...(savedSettings.termsContent || {}),
        sections:
          Array.isArray(savedSettings.termsContent?.sections) &&
          savedSettings.termsContent.sections.length > 0
            ? savedSettings.termsContent.sections
            : DEFAULT_TERMS_SECTIONS,
      },
      leaderboardConfig: {
        ...DEFAULT_APP_SETTINGS.leaderboardConfig!,
        ...(savedSettings.leaderboardConfig || {}),
      },
    };
    if (!parsed.sessionSecret) {
      parsed.sessionSecret = crypto.randomBytes(32).toString('hex');
    }
    return parsed;
  } catch {
    const initial = seedInitialState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

let db: DatabaseState = loadDatabase();
syncLeaderboardWithUsers();

function saveDatabase(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

interface AuthedRequest extends Request {
  user?: StoredUser;
}

function isAdminRole(role?: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  const found = db.users.find((u) => u.id === userId);
  if (!found) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (found.status === 'Banned' && !isAdminRole(found.role)) {
    res.status(403).json({ error: 'Your account has been suspended.' });
    return;
  }
  req.user = found;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Invalid or expired admin session.' });
    return;
  }
  const found = db.users.find((u) => u.id === userId);
  if (!found || !isAdminRole(found.role)) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  if (found.status === 'Banned') {
    res.status(403).json({ error: 'Admin account is suspended.' });
    return;
  }
  req.user = found;
  next();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const userId = verifyToken(header.slice(7).trim());
    if (userId) {
      req.user = db.users.find((u) => u.id === userId);
    }
  }
  next();
}

function creditReferralRecord(record: ReferralRecord): void {
  if (record.status === 'Credited' || record.status === 'Revoked') return;
  const referrer = db.users.find((u) => u.id === record.referrerId);
  const friend = db.users.find((u) => u.id === record.referredUserId);
  if (!referrer || referrer.status === 'Banned' || referrer.referralSuspended) {
    record.status = 'Flagged';
    record.flagReason = 'Referrer account restricted or suspended.';
    return;
  }
  const ownerBonus = Math.max(0, Number(record.ownerBonus || 0));
  const friendBonus = Math.max(0, Number(record.friendBonus || 0));

  if (ownerBonus > 0) {
    referrer.bonusBalance = Number(((referrer.bonusBalance || 0) + ownerBonus).toFixed(2));
    referrer.balance = computeTotalBalance(referrer);
    referrer.coins = referrer.balance;
    referrer.referredCount = (referrer.referredCount || 0) + 1;
    referrer.referralEarnings = Number(((referrer.referralEarnings || 0) + ownerBonus).toFixed(2));
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: referrer.id,
      type: 'BONUS',
      amount: ownerBonus,
      title: `Referral Bonus (${record.referredUsername})`,
      upiOrRef: `REF-${record.id}`,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    });
  } else {
    referrer.referredCount = (referrer.referredCount || 0) + 1;
  }

  if (friend && friendBonus > 0 && friend.status !== 'Banned') {
    friend.bonusBalance = Number(((friend.bonusBalance || 0) + friendBonus).toFixed(2));
    friend.balance = computeTotalBalance(friend);
    friend.coins = friend.balance;
    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: friend.id,
      type: 'BONUS',
      amount: friendBonus,
      title: `Welcome Referral Bonus (${record.codeUsed})`,
      upiOrRef: `REF-${record.id}`,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    });
  }

  record.status = 'Credited';
  record.creditedAt = new Date().toISOString();
}

function processPendingReferralTrigger(
  referredUserId: string,
  triggerEvent: 'FIRST_JOIN' | 'FIRST_DEPOSIT',
): void {
  const settings = getActiveSettings();
  if (settings.referralEnabled === false) return;
  const records = (db.referrals || []).filter(
    (r) => r.referredUserId === referredUserId && r.status === 'Pending' && r.trigger === triggerEvent,
  );
  for (const r of records) {
    creditReferralRecord(r);
  }
}

function parseIstStartTimeMs(match: TournamentMatch): number | null {
  if (match.startsAt) {
    const ms = new Date(match.startsAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }

  const combined =
    match.dateLabel && match.timeLabel ? `${match.dateLabel} · ${match.timeLabel}` : match.startTime;

  const dmyMatch = combined.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*[·•-]?\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i,
  );
  if (dmyMatch) {
    const [, dd, mm, yyyy, hhRaw, minStr, ampm] = dmyMatch;
    let hh = Number(hhRaw);
    if (ampm.toLowerCase() === 'pm' && hh < 12) hh += 12;
    if (ampm.toLowerCase() === 'am' && hh === 12) hh = 0;
    const iso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${String(hh).padStart(2, '0')}:${minStr}:00+05:30`;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? null : ms;
  }

  const todayMatch = combined.match(/^Today\s*[·•-]?\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (todayMatch) {
    const [, hhRaw, minStr, ampm] = todayMatch;
    let hh = Number(hhRaw);
    if (ampm.toLowerCase() === 'pm' && hh < 12) hh += 12;
    if (ampm.toLowerCase() === 'am' && hh === 12) hh = 0;

    const istDateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const iso = `${istDateParts}T${String(hh).padStart(2, '0')}:${minStr}:00+05:30`;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? null : ms;
  }

  return null;
}

function sanitizeMatchesForUser(matches: TournamentMatch[], userId?: string) {
  const now = Date.now();
  return matches.map((m) => {
    const hasJoined = Boolean(userId && m.joinedUsers.some((j) => j.userId === userId));
    const isInstantPrivate = Boolean(m.isPrivate || m.startTime === 'Open Now');
    const startsMs = isInstantPrivate ? null : parseIstStartTimeMs(m);
    const revealMs = startsMs !== null ? startsMs - TEN_MINUTES_MS : null;

    const isRevealWindowOpen =
      isInstantPrivate || m.status !== 'UPCOMING' || revealMs === null || now >= revealMs;
    const roomRevealed = hasJoined && isRevealWindowOpen;

    return {
      ...m,
      startsAt: startsMs !== null ? new Date(startsMs).toISOString() : m.startsAt,
      revealAt: revealMs !== null ? new Date(revealMs).toISOString() : undefined,
      roomRevealed,
      roomId: roomRevealed ? m.roomId : hasJoined ? 'Reveals 10m before' : 'Join to Reveal',
      roomPassword: roomRevealed ? m.roomPassword : '••••',
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  let broadcastLiveEvent: (payload: Record<string, unknown>) => void = () => {};

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'zonex-arena', timestamp: new Date().toISOString() });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      revokeSessionByToken(header.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const settings = getActiveSettings();
    if (!settings.registrationsEnabled) {
      res.status(403).json({ error: 'New player registrations are temporarily paused.' });
      return;
    }

    const {
      firstName,
      lastName,
      username,
      countryCode,
      mobile,
      email,
      referralCode,
      password,
      inGameName,
    } = req.body ?? {};

    if (
      typeof firstName !== 'string' ||
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({ error: 'Name, Username, Email, and Password are required.' });
      return;
    }

    const cleanFirst = firstName.trim().slice(0, 40);
    const cleanLast = (typeof lastName === 'string' ? lastName.trim() : 'Player').slice(0, 40);
    const cleanUser = username.trim().slice(0, 40);
    const cleanEmail = email.trim().toLowerCase().slice(0, 120);
    const cleanMobile = typeof mobile === 'string' ? mobile.replace(/\D/g, '').slice(0, 15) : '';
    const cleanIgn =
      typeof inGameName === 'string' && inGameName.trim().length >= 2
        ? inGameName.trim().slice(0, 30)
        : cleanUser;

    if (!cleanFirst || cleanUser.length < 2) {
      res.status(400).json({ error: 'Please enter a valid Name and Username.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (
      db.users.some(
        (u) =>
          u.username.toLowerCase() === cleanUser.toLowerCase() ||
          u.email.toLowerCase() === cleanEmail,
      )
    ) {
      res.status(409).json({ error: 'An account with this username or email already exists.' });
      return;
    }

    const cleanRefCode =
      typeof referralCode === 'string' ? referralCode.trim().slice(0, 32) : '';

    const salt = crypto.randomBytes(16).toString('hex');
    const newUser: StoredUser = {
      id: `user-${crypto.randomUUID().slice(0, 10)}`,
      role: 'player',
      status: 'Active',
      firstName: cleanFirst,
      lastName: cleanLast,
      username: cleanUser,
      countryCode: typeof countryCode === 'string' ? countryCode.slice(0, 8) : '+91',
      mobile: cleanMobile,
      email: cleanEmail,
      referralCode: cleanRefCode,
      myReferralCode: `ZX${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      rankTitle: 'Contender',
      level: 1,
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      bonusBalance: 0,
      coins: 0,
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      dateOfBirth: '',
      gender: 'Male',
      avatarPreset: 'emblem',
      savedGameName: cleanIgn,
      savedGameUid: '',
      referredCount: 0,
      referralEarnings: 0,
      createdAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
    };

    db.users.push(newUser);

    if (cleanRefCode && settings.referralEnabled !== false) {
      const refLower = cleanRefCode.toLowerCase();
      const referrer = db.users.find(
        (u) =>
          u.id !== newUser.id &&
          ((u.myReferralCode || '').toLowerCase() === refLower ||
            u.username.toLowerCase() === refLower),
      );
      if (referrer) {
        const trigger = settings.referralRewardTrigger || 'FIRST_JOIN';
        const ownerBonus = Math.max(0, Number(settings.referralOwnerBonus ?? 15));
        const friendBonus = Math.max(0, Number(settings.referralFriendBonus ?? 10));
        const maxRefs = Math.max(1, Number(settings.maxReferralsPerUser ?? 50));
        db.referrals = db.referrals || [];
        const existingCount = db.referrals.filter(
          (r) => r.referrerId === referrer.id && r.status !== 'Revoked',
        ).length;
        const duplicateMobile =
          Boolean(cleanMobile) &&
          db.users.some((u) => u.id !== newUser.id && u.mobile === cleanMobile);
        const flagged =
          duplicateMobile ||
          Boolean(referrer.referralSuspended) ||
          referrer.status === 'Banned' ||
          existingCount >= maxRefs;

        const record: ReferralRecord = {
          id: `ref-${crypto.randomUUID().slice(0, 8)}`,
          referrerId: referrer.id,
          referrerUsername: referrer.username,
          referredUserId: newUser.id,
          referredUsername: newUser.username,
          codeUsed: cleanRefCode,
          ownerBonus,
          friendBonus,
          trigger,
          status: flagged ? 'Flagged' : 'Pending',
          ...(flagged
            ? {
                flagReason: duplicateMobile
                  ? 'Duplicate mobile number detected'
                  : existingCount >= maxRefs
                    ? 'Referral cap reached'
                    : 'Referrer suspended',
              }
            : {}),
          createdAt: new Date().toISOString(),
        };
        db.referrals.unshift(record);
        if (!flagged && trigger === 'SIGNUP') {
          creditReferralRecord(record);
        }
      }
    }

    saveDatabase();

    const token = createToken(newUser.id);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password } = req.body ?? {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Identifier and password are required.' });
      return;
    }
    const found = findUserByIdentifier(identifier);
    if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });
      return;
    }
    if (found.status === 'Banned' && !isAdminRole(found.role)) {
      res.status(403).json({ error: 'Your account has been suspended.' });
      return;
    }
    const token = createToken(found.id);
    res.json({ token, user: sanitizeUser(found) });
  });

  app.post('/api/auth/guest', (_req: Request, res: Response) => {
    const settings = getActiveSettings();
    if (settings.guestLoginEnabled === false) {
      res.status(403).json({ error: 'Guest / Temporary ID login is disabled by administrator.' });
      return;
    }
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const salt = crypto.randomBytes(16).toString('hex');
    const guestUser: StoredUser = {
      id: `user-temp-${crypto.randomUUID().slice(0, 10)}`,
      role: 'player',
      status: 'Active',
      firstName: 'Guest',
      lastName: suffix,
      username: `temp_${suffix.toLowerCase()}`,
      countryCode: '+91',
      mobile: '',
      email: `temp_${suffix.toLowerCase()}@temp.zonexarena.local`,
      referralCode: '',
      myReferralCode: `ZXTMP${suffix.slice(0, 4)}`,
      rankTitle: 'Temporary Player',
      level: 1,
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      bonusBalance: 0,
      coins: 0,
      payoutsCount: 0,
      totalWithdrawals: 0,
      matchesPlayed: 0,
      totalKilled: 0,
      amountWon: 0,
      winRate: 0,
      darkMode: false,
      language: 'en',
      dateOfBirth: '',
      gender: 'Male',
      avatarPreset: 'emblem',
      savedGameName: `temp_${suffix.toLowerCase()}`,
      savedGameUid: '',
      referredCount: 0,
      referralEarnings: 0,
      createdAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex'), salt),
    };
    db.users.push(guestUser);
    saveDatabase();
    const token = createToken(guestUser.id);
    res.status(201).json({ token, user: sanitizeUser(guestUser) });
  });

  app.get('/api/bootstrap', optionalAuth, (req: AuthedRequest, res: Response) => {
    syncLeaderboardWithUsers();
    res.json({
      categories: db.categories,
      matches: sanitizeMatchesForUser(db.matches, req.user?.id),
      leaderboard: db.leaderboard,
      feedbacks: db.feedbacks,
      recentWithdrawals: db.recentWithdrawals,
      announcements: db.announcements,
      banners: db.banners || [],
      notifications: (db.notifications || []).filter(
        (n) => !n.targetUserId || n.targetUserId === 'ALL' || n.targetUserId === req.user?.id,
      ),
      appSettings: getActiveSettings(),
    });
  });

  app.get('/api/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const transactions = db.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const deposits = (db.deposits || [])
      .filter((d) => d.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const withdrawals = (db.withdrawals || [])
      .filter((w) => w.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const matchStats = db.matchStats
      .filter((s) => s.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const joinedMatches = sanitizeMatchesForUser(
      db.matches.filter((m) => m.joinedUsers.some((j) => j.userId === user.id)),
      user.id,
    );
    const tickets = (db.tickets || [])
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const referrals = (db.referrals || [])
      .filter((r) => r.referrerId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const promoSubmissions = (db.promoSubmissions || [])
      .filter((p) => p.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      user: sanitizeUser(user),
      transactions,
      deposits,
      withdrawals,
      matchStats,
      joinedMatches,
      tickets,
      referrals,
      promoSubmissions,
    });
  });

  app.patch('/api/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const body = req.body ?? {};
    const hasProfileMutation =
      body.firstName !== undefined ||
      body.lastName !== undefined ||
      body.countryCode !== undefined ||
      body.mobile !== undefined ||
      body.email !== undefined ||
      body.dateOfBirth !== undefined ||
      body.gender !== undefined ||
      body.avatarPreset !== undefined ||
      body.avatarUrl !== undefined ||
      body.savedGameName !== undefined ||
      body.savedGameUid !== undefined;

    if (user.profileEditRestricted && hasProfileMutation) {
      res.status(403).json({
        error:
          user.restrictionReason ||
          'Profile & Game ID edits are restricted on your account. Contact Customer Support.',
      });
      return;
    }

    if (typeof body.firstName === 'string' && body.firstName.trim()) {
      user.firstName = body.firstName.trim().slice(0, 40);
    }
    if (typeof body.lastName === 'string') {
      user.lastName = body.lastName.trim().slice(0, 40);
    }
    if (typeof body.countryCode === 'string' && body.countryCode.trim()) {
      user.countryCode = body.countryCode.trim().slice(0, 8);
    }
    if (typeof body.mobile === 'string') {
      const cleanDigits = body.mobile.replace(/\D/g, '').slice(0, 15);
      if (cleanDigits && cleanDigits.length < 7) {
        res.status(400).json({ error: 'Please enter a valid mobile number (7–15 digits).' });
        return;
      }
      user.mobile = cleanDigits;
    }
    if (typeof body.email === 'string' && body.email.trim()) {
      const cleanEmail = body.email.trim().toLowerCase().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      user.email = cleanEmail;
    }
    if (typeof body.dateOfBirth === 'string') user.dateOfBirth = body.dateOfBirth.slice(0, 20);
    if (body.gender === 'Male' || body.gender === 'Female') user.gender = body.gender;
    if (typeof body.avatarPreset === 'string') user.avatarPreset = body.avatarPreset.slice(0, 30);
    if (typeof body.avatarUrl === 'string') {
      if (body.avatarUrl && !isValidImageDataUrl(body.avatarUrl) && !body.avatarUrl.startsWith('https://')) {
        res.status(400).json({ error: 'Invalid avatar image format.' });
        return;
      }
      user.avatarUrl = body.avatarUrl;
    }
    if (typeof body.darkMode === 'boolean') user.darkMode = body.darkMode;
    const validLangs: AppLanguage[] = ['en', 'hi', 'bn', 'mr', 'ta', 'te', 'gu', 'pa'];
    if (validLangs.includes(body.language)) user.language = body.language;
    if (typeof body.savedGameName === 'string') {
      user.savedGameName = body.savedGameName.trim().slice(0, 30);
    }
    if (typeof body.savedGameUid === 'string') {
      const cleanUid = body.savedGameUid.trim().slice(0, 14);
      if (cleanUid && !/^\d{6,14}$/.test(cleanUid)) {
        res.status(400).json({ error: 'Please enter a valid numeric Game UID (6–14 digits).' });
        return;
      }
      user.savedGameUid = cleanUid;
    }

    user.updatedAt = new Date().toISOString();
    saveDatabase();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/me/change-password', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const { oldPassword, newPassword } = req.body ?? {};
    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Current and new passwords are required.' });
      return;
    }
    if (!verifyPassword(oldPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    user.passwordSalt = newSalt;
    user.passwordHash = hashPassword(newPassword, newSalt);
    saveDatabase();
    res.json({ message: 'Password updated successfully.' });
  });

  app.post('/api/tournaments/:matchId/join', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const match = db.matches.find((m) => m.id === req.params.matchId);
    if (!match) {
      res.status(404).json({ error: 'Tournament match not found.' });
      return;
    }
    if (match.status !== 'UPCOMING') {
      res.status(400).json({ error: 'Match is no longer open for joining.' });
      return;
    }
    if (match.joinedUsers.some((j) => j.userId === user.id)) {
      res.status(400).json({ error: 'You have already joined this match.' });
      return;
    }
    if (match.filledSlots >= match.maxSlots) {
      res.status(400).json({ error: 'Match slots are full.' });
      return;
    }

    const inGameName = typeof req.body?.inGameName === 'string' ? req.body.inGameName.trim().slice(0, 30) : '';
    const gameUid = typeof req.body?.uid === 'string' ? req.body.uid.trim() : '';
    const requestedPos = req.body?.position !== undefined ? Number(req.body.position) : undefined;

    if (inGameName.length < 2) {
      res.status(400).json({ error: 'Please enter a valid In-Game Name.' });
      return;
    }
    if (!/^\d{6,14}$/.test(gameUid)) {
      res.status(400).json({ error: 'Please enter a valid numeric Free Fire UID (6–14 digits).' });
      return;
    }

    const taken = new Set<number>(match.takenPositions || []);
    let chosenPos = requestedPos;
    if (chosenPos !== undefined) {
      if (!Number.isInteger(chosenPos) || chosenPos < 1 || chosenPos > match.maxSlots) {
        res.status(400).json({ error: `Position must be between 1 and ${match.maxSlots}.` });
        return;
      }
      if (taken.has(chosenPos)) {
        res.status(400).json({ error: `Position #${chosenPos} is already taken.` });
        return;
      }
    } else {
      for (let p = 1; p <= match.maxSlots; p += 1) {
        if (!taken.has(p)) {
          chosenPos = p;
          break;
        }
      }
    }
    if (chosenPos === undefined) {
      res.status(400).json({ error: 'No slots available.' });
      return;
    }

    const totalBal = computeTotalBalance(user);
    if (totalBal < match.entryFee) {
      res.status(400).json({ error: 'Insufficient wallet balance. Add coins in My Wallet.' });
      return;
    }

    let rem = match.entryFee;
    const fromDep = Math.min(user.depositedBalance || 0, rem);
    user.depositedBalance = Number(((user.depositedBalance || 0) - fromDep).toFixed(2));
    rem = Number((rem - fromDep).toFixed(2));

    const fromBonus = Math.min(user.bonusBalance || 0, rem);
    user.bonusBalance = Number(((user.bonusBalance || 0) - fromBonus).toFixed(2));
    rem = Number((rem - fromBonus).toFixed(2));

    const fromWin = Math.min(user.winningBalance || 0, rem);
    user.winningBalance = Number(((user.winningBalance || 0) - fromWin).toFixed(2));

    user.balance = computeTotalBalance(user);
    user.coins = user.balance;
    user.matchesPlayed = (user.matchesPlayed || 0) + 1;
    user.savedGameName = inGameName;
    user.savedGameUid = gameUid;

    taken.add(chosenPos);
    match.takenPositions = Array.from(taken).sort((a, b) => a - b);
    match.filledSlots = (match.filledSlots || 0) + 1;
    match.joinedUsers.push({
      userId: user.id,
      username: user.username,
      inGameName,
      uid: gameUid,
      position: chosenPos,
      joinedAt: new Date().toISOString(),
    });

    if (match.entryFee > 0) {
      db.transactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        type: 'ENTRY_FEE',
        amount: match.entryFee,
        title: `Joined ${match.title}`,
        upiOrRef: `MATCH-${match.id}`,
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
      });
    }

    db.matchStats.unshift({
      id: `stat-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      matchId: match.id,
      matchInfo: `${match.teamType.toUpperCase()} - ${match.title}`,
      dateTime: new Date().toLocaleString('en-IN'),
      paid: match.entryFee,
      won: 0,
      createdAt: new Date().toISOString(),
    });

    processPendingReferralTrigger(user.id, 'FIRST_JOIN');

    syncLeaderboardWithUsers();
    saveDatabase();
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    broadcastLiveEvent({ type: 'bootstrap:updated' });

    const [sanitizedMatch] = sanitizeMatchesForUser([match], user.id);
    res.json({
      user: sanitizeUser(user),
      match: sanitizedMatch,
      transactions: db.transactions.filter((t) => t.userId === user.id),
      matchStats: db.matchStats.filter((s) => s.userId === user.id),
      leaderboard: db.leaderboard,
    });
  });

  app.post('/api/contests/private', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 50) : '';
    const teamType = req.body?.teamType as '1v1' | '2v2' | '4v4';
    const entryFee = Number(req.body?.entryFee || 0);
    const map = typeof req.body?.map === 'string' ? req.body.map.trim().slice(0, 30) : 'Iron Cage';

    if (title.length < 3 || !['1v1', '2v2', '4v4'].includes(teamType)) {
      res.status(400).json({ error: 'Valid room title and team format are required.' });
      return;
    }
    if (!Number.isFinite(entryFee) || entryFee < 0 || entryFee > 1000) {
      res.status(400).json({ error: 'Entry fee must be between ₹0 and ₹1000.' });
      return;
    }

    const maxSlots = teamType === '1v1' ? 2 : teamType === '2v2' ? 4 : 8;
    const inviteCode = `ZX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const match: TournamentMatch = {
      id: `match-pvt-${crypto.randomUUID().slice(0, 8)}`,
      categoryId: 'cat-pvt-contest',
      title,
      mode: `Private Contest · ${teamType}`,
      map: map || 'Iron Cage',
      teamType,
      entryFee,
      prizePool: Math.round(entryFee * maxSlots * 0.9),
      perKill: 0,
      maxSlots,
      filledSlots: 0,
      takenPositions: [],
      startTime: 'Open Now',
      status: 'UPCOMING',
      roomId: String(Math.floor(10000000 + Math.random() * 89999999)),
      roomPassword: inviteCode.slice(3, 7),
      isPrivate: true,
      inviteCode,
      hostUsername: user.username,
      joinedUsers: [],
    };
    db.matches.unshift(match);
    saveDatabase();

    const [sanitized] = sanitizeMatchesForUser([match], user.id);
    res.status(201).json({ match: sanitized });
  });

  app.get('/api/contests/private', requireAuth, (req: AuthedRequest, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
    const match = db.matches.find((m) => m.isPrivate && m.inviteCode?.toUpperCase() === code);
    if (!match) {
      res.status(404).json({ error: 'No Private Contest found with that Invite Code.' });
      return;
    }
    const [sanitized] = sanitizeMatchesForUser([match], req.user!.id);
    res.json({ match: sanitized });
  });

  app.post('/api/wallet/deposit', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.walletRestricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Wallet deposits are restricted on your account.',
      });
      return;
    }
    const settings = getActiveSettings();
    const minCoins = Math.max(1, settings.minAddCoins ?? 10);
    const maxCoins = Math.max(minCoins, settings.maxAddCoins ?? 10000);
    const coinsPerRupee = Math.max(0.1, settings.coinsPerRupee ?? 1);

    const amount = Number(req.body?.amount);
    const method = typeof req.body?.method === 'string' ? req.body.method.trim().slice(0, 30) : 'UPI';
    const utr = typeof req.body?.utr === 'string' ? req.body.utr.trim().slice(0, 36) : '';
    const screenshotUrl =
      typeof req.body?.screenshotUrl === 'string' ? req.body.screenshotUrl.trim() : undefined;

    if (!Number.isFinite(amount) || amount < minCoins || amount > maxCoins) {
      res.status(400).json({ error: `Deposit amount must be between ₹${minCoins} and ₹${maxCoins}.` });
      return;
    }
    if (utr.length < 6) {
      res.status(400).json({ error: 'Please enter a valid 6–36 character UPI UTR / Transaction ID.' });
      return;
    }
    const normalizedUtr = utr.toUpperCase();
    if (
      (db.deposits || []).some(
        (d) => d.status !== 'Rejected' && d.utr.trim().toUpperCase() === normalizedUtr,
      )
    ) {
      res.status(409).json({ error: 'This UTR / Transaction ID has already been submitted.' });
      return;
    }
    if (screenshotUrl && !isValidImageDataUrl(screenshotUrl)) {
      res.status(400).json({ error: 'Payment screenshot must be an image under 280 KB.' });
      return;
    }

    const coins = Number((amount * coinsPerRupee).toFixed(2));
    const dep: DepositRequest = {
      id: `dep-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      amount: Number(amount.toFixed(2)),
      coins,
      method,
      utr,
      screenshotUrl,
      testMode: Boolean(settings.testMode),
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    const tx: WalletTransaction = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: 'DEPOSIT',
      amount: coins,
      title: `Add Coins via ${method} (₹${dep.amount})`,
      upiOrRef: `UTR-${utr}`,
      method,
      screenshotUrl,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    db.deposits = db.deposits || [];
    db.deposits.unshift(dep);
    db.transactions.unshift(tx);
    saveDatabase();

    res.status(201).json({
      user: sanitizeUser(user),
      deposits: db.deposits.filter((d) => d.userId === user.id),
      transactions: db.transactions.filter((t) => t.userId === user.id),
    });
  });

  app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.walletRestricted) {
      res.status(403).json({
        error: user.restrictionReason || 'Withdrawals are restricted on your account.',
      });
      return;
    }
    const settings = getActiveSettings();
    const minW = Math.max(1, settings.minWithdrawal || 20);
    const maxW = Math.max(minW, settings.maxWithdrawal || 50000);

    const amount = Number(req.body?.amount);
    const method: 'UPI' | 'BANK' = req.body?.method === 'BANK' ? 'BANK' : 'UPI';
    const upiId = typeof req.body?.upiId === 'string' ? req.body.upiId.trim().slice(0, 100) : '';
    const bankAccountName =
      typeof req.body?.bankAccountName === 'string' ? req.body.bankAccountName.trim().slice(0, 60) : '';
    const bankAccountNumber =
      typeof req.body?.bankAccountNumber === 'string'
        ? req.body.bankAccountNumber.replace(/\D/g, '').slice(0, 24)
        : '';
    const bankIfsc =
      typeof req.body?.bankIfsc === 'string'
        ? req.body.bankIfsc.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14)
        : '';

    if (!Number.isFinite(amount) || amount < minW || amount > maxW) {
      res.status(400).json({ error: `Withdrawal amount must be between ₹${minW} and ₹${maxW}.` });
      return;
    }
    if (method === 'UPI' && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(upiId)) {
      res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. player@upi).' });
      return;
    }
    if (
      method === 'BANK' &&
      (bankAccountName.length < 2 || !/^\d{6,20}$/.test(bankAccountNumber) || !/^[A-Z0-9]{6,14}$/.test(bankIfsc))
    ) {
      res.status(400).json({ error: 'Please enter valid Bank Account details and IFSC code.' });
      return;
    }
    if ((user.winningBalance || 0) < amount) {
      res.status(400).json({
        error: `Only winnings can be redeemed. Available winning balance: ₹${(user.winningBalance || 0).toFixed(1)}`,
      });
      return;
    }

    const rounded = Number(amount.toFixed(2));
    user.winningBalance = Number(((user.winningBalance || 0) - rounded).toFixed(2));
    user.balance = computeTotalBalance(user);
    user.coins = user.balance;
    user.payoutsCount = (user.payoutsCount || 0) + 1;
    user.totalWithdrawals = Number(((user.totalWithdrawals || 0) + rounded).toFixed(2));

    const maskedAcc =
      bankAccountNumber.length > 4 ? `XXXX${bankAccountNumber.slice(-4)}` : bankAccountNumber;

    const wdr: WithdrawalRequest = {
      id: `wdr-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      amount: rounded,
      method,
      ...(method === 'UPI' ? { upiId } : { bankAccountName, bankAccountNumber, bankIfsc }),
      status: 'Pending',
      refunded: false,
      createdAt: new Date().toISOString(),
    };

    const tx: WalletTransaction = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: 'WITHDRAW',
      amount: rounded,
      title: method === 'UPI' ? `Withdraw to UPI (${upiId})` : `Bank Transfer (${maskedAcc})`,
      upiOrRef: method === 'UPI' ? upiId : `${maskedAcc} · ${bankIfsc}`,
      payoutMethod: method,
      ...(method === 'BANK' ? { bankDetails: `${bankAccountName} · ${maskedAcc} (${bankIfsc})` } : {}),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    db.withdrawals = db.withdrawals || [];
    db.withdrawals.unshift(wdr);
    db.transactions.unshift(tx);
    db.recentWithdrawals.unshift({
      id: `wd-${crypto.randomUUID().slice(0, 6)}`,
      username: user.username,
      amount: rounded,
      verified: true,
      timeAgo: 'Just now',
    });
    db.recentWithdrawals = db.recentWithdrawals.slice(0, 15);
    saveDatabase();

    broadcastLiveEvent({ type: 'withdrawal:created', recentWithdrawals: db.recentWithdrawals });

    res.status(201).json({
      user: sanitizeUser(user),
      withdrawals: db.withdrawals.filter((w) => w.userId === user.id),
      transactions: db.transactions.filter((t) => t.userId === user.id),
      recentWithdrawals: db.recentWithdrawals,
    });
  });

  app.post('/api/promo-submit', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const settings = getActiveSettings();
    if (settings.promoChallengeEnabled === false) {
      res.status(403).json({ error: 'Promo challenge submissions are currently paused.' });
      return;
    }
    const { videoUrl, channelName } = req.body ?? {};
    if (typeof videoUrl !== 'string' || !/^https:\/\/.*/i.test(videoUrl.trim())) {
      res.status(400).json({ error: 'Please enter a valid https:// video link' });
      return;
    }
    if (typeof channelName !== 'string' || channelName.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your channel name' });
      return;
    }
    const submission: PromoSubmission = {
      id: `promo-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      videoUrl: videoUrl.trim().slice(0, 200),
      channelName: channelName.trim().slice(0, 60),
      status: 'UNDER_REVIEW',
      createdAt: new Date().toISOString(),
    };
    db.promoSubmissions.unshift(submission);
    saveDatabase();
    res.status(201).json({ submission });
  });

  app.post('/api/promo-codes/redeem', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.walletRestricted) {
      res.status(403).json({ error: 'Promo code redemption is restricted on your account.' });
      return;
    }
    const codeInput = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!codeInput) {
      res.status(400).json({ error: 'Please enter a promo code.' });
      return;
    }
    db.promoCodes = db.promoCodes || [];
    const promo = db.promoCodes.find((p) => p.code.trim().toUpperCase() === codeInput);
    if (!promo || !promo.active) {
      res.status(404).json({ error: 'Promo code is invalid or inactive.' });
      return;
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'This promo code has expired.' });
      return;
    }
    if (promo.usedCount >= promo.maxUses) {
      res.status(400).json({ error: 'This promo code has reached its redemption limit.' });
      return;
    }
    if (promo.usedByUserIds.includes(user.id)) {
      res.status(400).json({ error: 'You have already redeemed this promo code.' });
      return;
    }

    const reward = Math.max(0, Number(promo.rewardAmount || 0));
    const walletKey = promo.rewardWallet || 'bonusBalance';
    if (walletKey === 'depositedBalance') {
      user.depositedBalance = Number(((user.depositedBalance || 0) + reward).toFixed(2));
    } else if (walletKey === 'winningBalance') {
      user.winningBalance = Number(((user.winningBalance || 0) + reward).toFixed(2));
    } else {
      user.bonusBalance = Number(((user.bonusBalance || 0) + reward).toFixed(2));
    }
    user.balance = computeTotalBalance(user);
    user.coins = user.balance;
    promo.usedCount += 1;
    promo.usedByUserIds.push(user.id);

    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: 'BONUS',
      amount: reward,
      title: `Promo Code Redeemed (${promo.code})`,
      upiOrRef: `PROMO-${promo.code}`,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    });
    saveDatabase();

    res.json({
      message: `₹${reward} credited via promo code ${promo.code}!`,
      user: sanitizeUser(user),
      transactions: db.transactions.filter((t) => t.userId === user.id),
    });
  });

  app.post('/api/feedback', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 4) {
      res.status(400).json({ error: 'Please select a star rating (1–5) and enter feedback' });
      return;
    }
    const entry: FeedbackEntry = {
      id: `fb-${crypto.randomUUID().slice(0, 6)}`,
      userId: user.id,
      username: user.username,
      rating,
      comment: comment.slice(0, 160),
      createdAt: new Date().toISOString(),
      avatarUrl: user.avatarUrl,
    };
    db.feedbacks.unshift(entry);
    db.feedbacks = db.feedbacks.slice(0, 20);
    saveDatabase();
    broadcastLiveEvent({ type: 'feedback:created', entry, feedbacks: db.feedbacks });
    res.status(201).json({ feedbacks: db.feedbacks });
  });

  app.post('/api/support/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 120) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (subject.length < 3 || message.length < 5) {
      res.status(400).json({ error: 'Please enter a valid subject and message.' });
      return;
    }
    const ticket: SupportTicket = {
      id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      subject,
      message,
      status: 'Open',
      createdAt: new Date().toISOString(),
    };
    db.tickets = db.tickets || [];
    db.tickets.unshift(ticket);
    saveDatabase();
    res.status(201).json({
      ticket,
      tickets: db.tickets.filter((t) => t.userId === user.id),
    });
  });

  // =========================================================================
  // ADMIN AUTH & COMMAND CENTER API SUITE (Role-Gated, Shared DB)
  // =========================================================================

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const hasAdmin = db.users.some((u) => isAdminRole(u.role));
    res.json({
      isConfigured: hasAdmin,
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const hasAdmin = db.users.some((u) => isAdminRole(u.role));
    if (hasAdmin) {
      res.status(403).json({ error: 'Admin account is already configured. Please login.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : 'ZoneX Admin';
    const usernameInput =
      typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 40) : 'admin';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    const existing = db.users.find((u) => u.email.toLowerCase() === email);
    const salt = crypto.randomBytes(16).toString('hex');
    let adminUser: StoredUser;
    if (existing) {
      existing.role = 'super_admin';
      existing.status = 'Active';
      existing.passwordSalt = salt;
      existing.passwordHash = hashPassword(password, salt);
      adminUser = existing;
    } else {
      const nameParts = name.split(/\s+/);
      adminUser = {
        id: `admin-${crypto.randomUUID().slice(0, 8)}`,
        role: 'super_admin',
        status: 'Active',
        firstName: nameParts[0] || 'ZoneX',
        lastName: nameParts.slice(1).join(' ') || 'Admin',
        username:
          db.users.some((u) => u.username.toLowerCase() === usernameInput.toLowerCase())
            ? `${usernameInput}_${crypto.randomBytes(2).toString('hex')}`
            : usernameInput,
        countryCode: '+91',
        mobile: '',
        email,
        referralCode: '',
        myReferralCode: 'ZXADMIN',
        rankTitle: 'Super Admin',
        level: 99,
        balance: 0,
        depositedBalance: 0,
        winningBalance: 0,
        bonusBalance: 0,
        coins: 0,
        payoutsCount: 0,
        totalWithdrawals: 0,
        matchesPlayed: 0,
        totalKilled: 0,
        amountWon: 0,
        winRate: 0,
        darkMode: true,
        language: 'en',
        referredCount: 0,
        referralEarnings: 0,
        createdAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: hashPassword(password, salt),
      };
      db.users.push(adminUser);
    }

    appendAuditLog(
      { uid: adminUser.id, role: 'super_admin' },
      'ADMIN_CLAIMED',
      `Initial super_admin account claimed for ${adminUser.email}`,
      'users',
      adminUser.id,
      'critical',
    );
    saveDatabase();

    const token = createToken(adminUser.id);
    res.status(201).json({ token, user: sanitizeUser(adminUser) });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const identifier =
      typeof req.body?.identifier === 'string'
        ? req.body.identifier
        : typeof req.body?.email === 'string'
          ? req.body.email
          : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier.trim() || !password) {
      res.status(400).json({ error: 'Email/Username and password are required.' });
      return;
    }

    const found = findUserByIdentifier(identifier);
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envPasscodeMatch = Boolean(
      envPasscode &&
        password.length === envPasscode.length &&
        crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envPasscode)),
    );

    if (!found || !isAdminRole(found.role)) {
      res.status(403).json({ error: 'Invalid admin credentials or insufficient role permissions.' });
      return;
    }
    if (found.status === 'Banned') {
      res.status(403).json({ error: 'This admin account has been suspended.' });
      return;
    }
    const passwordValid =
      envPasscodeMatch || verifyPassword(password, found.passwordSalt, found.passwordHash);
    if (!passwordValid) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const token = createToken(found.id);
    res.json({ token, user: sanitizeUser(found) });
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthedRequest, res: Response) => {
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const players = db.users.filter((u) => !isAdminRole(u.role));
    const totalWalletBalance = Number(
      players.reduce((sum, u) => sum + computeTotalBalance(u), 0).toFixed(2),
    );
    const totalDeposits = Number(
      (db.deposits || [])
        .filter((d) => d.status === 'Approved')
        .reduce((sum, d) => sum + Number(d.amount || 0), 0)
        .toFixed(2),
    );
    const pendingWithdrawalsList = (db.withdrawals || []).filter((w) => w.status === 'Pending');
    const pendingDepositsList = (db.deposits || []).filter((d) => d.status === 'Pending');
    const openTicketsList = (db.tickets || []).filter((t) => t.status === 'Open');
    const pendingPromosList = (db.promoSubmissions || []).filter(
      (p) => p.status === 'UNDER_REVIEW',
    );

    res.json({
      stats: {
        totalPlayers: players.length,
        totalMatches: db.matches.length,
        activeMatches: db.matches.filter((m) => m.status === 'UPCOMING' || m.status === 'ONGOING')
          .length,
        totalWalletBalance,
        totalDeposits,
        pendingWithdrawals: pendingWithdrawalsList.length,
        pendingDeposits: pendingDepositsList.length,
        openTickets: openTicketsList.length,
        pendingPromos: pendingPromosList.length,
        totalMatchesCancelled: db.matches.filter((m) => m.status === 'CANCELLED').length,
      },
      recentMatches: db.matches.slice(0, 12),
      pendingWithdrawals: pendingWithdrawalsList,
      pendingDeposits: pendingDepositsList,
    });
  });

  // Players Management
  app.get('/api/admin/players', requireAdmin, (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const list = db.users
      .filter((u) => {
        if (statusFilter === 'Active' || statusFilter === 'Banned') {
          if (u.status !== statusFilter) return false;
        }
        if (!q) return true;
        return (
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.mobile || '').includes(q) ||
          (u.savedGameName || '').toLowerCase().includes(q) ||
          (u.savedGameUid || '').includes(q)
        );
      })
      .map((u) => sanitizeUser(u));
    res.json({ players: list });
  });

  app.get('/api/admin/players/:id', requireAdmin, (req: Request, res: Response) => {
    const found = db.users.find((u) => u.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    res.json({
      player: sanitizeUser(found),
      transactions: db.transactions.filter((t) => t.userId === found.id).slice(0, 100),
      deposits: (db.deposits || []).filter((d) => d.userId === found.id),
      withdrawals: (db.withdrawals || []).filter((w) => w.userId === found.id),
      matchStats: db.matchStats.filter((s) => s.userId === found.id),
      tickets: (db.tickets || []).filter((t) => t.userId === found.id),
      referrals: (db.referrals || []).filter(
        (r) => r.referrerId === found.id || r.referredUserId === found.id,
      ),
    });
  });

  app.patch('/api/admin/players/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const found = db.users.find((u) => u.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    const actor = req.user!;
    const body = req.body ?? {};
    const changes: string[] = [];

    if (body.status === 'Active' || body.status === 'Banned') {
      if (found.id === actor.id && body.status === 'Banned') {
        res.status(400).json({ error: 'You cannot suspend your own admin account.' });
        return;
      }
      found.status = body.status;
      changes.push(`status=${body.status}`);
    }
    if (typeof body.walletRestricted === 'boolean') {
      found.walletRestricted = body.walletRestricted;
      changes.push(`walletRestricted=${body.walletRestricted}`);
    }
    if (typeof body.profileEditRestricted === 'boolean') {
      found.profileEditRestricted = body.profileEditRestricted;
      changes.push(`profileEditRestricted=${body.profileEditRestricted}`);
    }
    if (typeof body.referralSuspended === 'boolean') {
      found.referralSuspended = body.referralSuspended;
      changes.push(`referralSuspended=${body.referralSuspended}`);
    }
    if (typeof body.restrictionReason === 'string') {
      found.restrictionReason = body.restrictionReason.trim().slice(0, 200);
    }
    if (
      (body.role === 'player' || body.role === 'admin' || body.role === 'super_admin') &&
      actor.role === 'super_admin'
    ) {
      if (found.id === actor.id && body.role !== 'super_admin') {
        res.status(400).json({ error: 'Cannot demote your own super_admin role.' });
        return;
      }
      found.role = body.role;
      changes.push(`role=${body.role}`);
    }
    if (typeof body.matchesPlayed === 'number' && Number.isFinite(body.matchesPlayed)) {
      found.matchesPlayed = Math.max(0, Math.round(body.matchesPlayed));
      changes.push(`matchesPlayed=${found.matchesPlayed}`);
    }
    if (typeof body.totalKilled === 'number' && Number.isFinite(body.totalKilled)) {
      found.totalKilled = Math.max(0, Math.round(body.totalKilled));
      changes.push(`totalKilled=${found.totalKilled}`);
    }
    if (typeof body.amountWon === 'number' && Number.isFinite(body.amountWon)) {
      found.amountWon = Math.max(0, Number(body.amountWon.toFixed(2)));
      changes.push(`amountWon=${found.amountWon}`);
    }
    if (typeof body.rankTitle === 'string' && body.rankTitle.trim()) {
      found.rankTitle = body.rankTitle.trim().slice(0, 40);
      changes.push(`rankTitle=${found.rankTitle}`);
    }
    if (typeof body.level === 'number' && Number.isFinite(body.level)) {
      found.level = Math.max(1, Math.round(body.level));
    }

    found.updatedAt = new Date().toISOString();
    syncLeaderboardWithUsers();
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'PLAYER_UPDATED',
      `Updated player ${found.username}: ${changes.join(', ') || 'metadata'}`,
      'users',
      found.id,
      body.status === 'Banned' ? 'warn' : 'info',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ player: sanitizeUser(found) });
  });

  app.post('/api/admin/players/:id/wallet', requireAdmin, (req: AuthedRequest, res: Response) => {
    const found = db.users.find((u) => u.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }
    const actor = req.user!;
    const type: 'credit' | 'debit' = req.body?.type === 'debit' ? 'debit' : 'credit';
    const walletKey: 'depositedBalance' | 'winningBalance' | 'bonusBalance' =
      req.body?.wallet === 'winningBalance'
        ? 'winningBalance'
        : req.body?.wallet === 'bonusBalance'
          ? 'bonusBalance'
          : 'depositedBalance';
    const amount = Number(req.body?.amount);
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 140)
        : `Admin manual ${type}`;

    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({ error: 'Amount must be between ₹1 and ₹100,000.' });
      return;
    }

    const rounded = Number(amount.toFixed(2));
    const currentPocket = Number(found[walletKey] || 0);
    if (type === 'debit' && currentPocket < rounded) {
      res.status(400).json({
        error: `Insufficient balance in ${walletKey} (Available: ₹${currentPocket.toFixed(2)}).`,
      });
      return;
    }

    found[walletKey] =
      type === 'credit'
        ? Number((currentPocket + rounded).toFixed(2))
        : Number((currentPocket - rounded).toFixed(2));
    found.balance = computeTotalBalance(found);
    found.coins = found.balance;

    if (type === 'credit' && walletKey === 'winningBalance') {
      found.amountWon = Number(((found.amountWon || 0) + rounded).toFixed(2));
    }

    db.transactions.unshift({
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: found.id,
      type: type === 'credit' ? (walletKey === 'winningBalance' ? 'WINNING' : 'BONUS') : 'ENTRY_FEE',
      amount: rounded,
      title: `${type === 'credit' ? 'Admin Credit' : 'Admin Debit'}: ${reason}`,
      upiOrRef: `ADM-${actor.username}`,
      adminNote: reason,
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    });

    syncLeaderboardWithUsers();
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      type === 'credit' ? 'WALLET_CREDIT' : 'WALLET_DEBIT',
      `${type === 'credit' ? 'Credited' : 'Debited'} ₹${rounded} (${walletKey}) for ${found.username}: ${reason}`,
      'users',
      found.id,
      'warn',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ player: sanitizeUser(found) });
  });

  // Matches & Private Contests Management
  app.get('/api/admin/matches', requireAdmin, (_req: Request, res: Response) => {
    res.json({ matches: db.matches, categories: db.categories });
  });

  app.post('/api/admin/matches', requireAdmin, (req: AuthedRequest, res: Response) => {
    const actor = req.user!;
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 90) : '';
    const categoryId =
      typeof body.categoryId === 'string' && db.categories.some((c) => c.id === body.categoryId)
        ? body.categoryId
        : db.categories[0]?.id || 'cat-battle-royale';
    if (title.length < 3) {
      res.status(400).json({ error: 'Match title must be at least 3 characters.' });
      return;
    }

    const isPrivate = Boolean(body.isPrivate || categoryId === 'cat-pvt-contest');
    const maxSlots = Math.max(2, Math.min(100, Math.round(Number(body.maxSlots || 48))));
    const inviteCode =
      isPrivate && typeof body.inviteCode === 'string' && body.inviteCode.trim()
        ? body.inviteCode.trim().toUpperCase().slice(0, 16)
        : isPrivate
          ? `ZX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
          : undefined;

    const match: TournamentMatch = {
      id: `match-${crypto.randomUUID().slice(0, 8)}`,
      categoryId,
      title,
      game: typeof body.game === 'string' ? body.game.trim().slice(0, 40) : 'Free Fire',
      mode: typeof body.mode === 'string' && body.mode.trim() ? body.mode.trim() : 'FairPlay Tournament',
      map: typeof body.map === 'string' && body.map.trim() ? body.map.trim() : 'Bermuda',
      teamType: ['Solo', 'Duo', 'Squad', '1v1', '2v2', '4v4'].includes(body.teamType)
        ? body.teamType
        : 'Solo',
      bannerUrl: typeof body.bannerUrl === 'string' ? body.bannerUrl.trim() : undefined,
      entryFee: Math.max(0, Number(body.entryFee || 0)),
      prizePool: Math.max(0, Number(body.prizePool || 0)),
      perKill: Math.max(0, Number(body.perKill || 0)),
      rank1Prize: body.rank1Prize !== undefined ? Math.max(0, Number(body.rank1Prize)) : undefined,
      rank2Prize: body.rank2Prize !== undefined ? Math.max(0, Number(body.rank2Prize)) : undefined,
      rank3Prize: body.rank3Prize !== undefined ? Math.max(0, Number(body.rank3Prize)) : undefined,
      maxSlots,
      filledSlots: 0,
      takenPositions: [],
      startTime: typeof body.startTime === 'string' && body.startTime.trim() ? body.startTime.trim() : 'Today · 09:00 PM',
      dateLabel: typeof body.dateLabel === 'string' ? body.dateLabel.trim() : undefined,
      timeLabel: typeof body.timeLabel === 'string' ? body.timeLabel.trim() : undefined,
      startsAt: typeof body.startsAt === 'string' && body.startsAt ? body.startsAt : undefined,
      status: ['UPCOMING', 'ONGOING', 'RESULTS'].includes(body.status) ? body.status : 'UPCOMING',
      roomId: typeof body.roomId === 'string' && body.roomId.trim() ? body.roomId.trim() : String(Math.floor(10000000 + Math.random() * 89999999)),
      roomPassword: typeof body.roomPassword === 'string' && body.roomPassword.trim() ? body.roomPassword.trim() : 'ZX99',
      isPrivate,
      inviteCode,
      hostUsername:
        typeof body.hostUsername === 'string' && body.hostUsername.trim()
          ? body.hostUsername.trim()
          : isPrivate
            ? actor.username
            : undefined,
      joinedUsers: [],
    };

    db.matches.unshift(match);
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'MATCH_CREATED',
      `Created match "${match.title}" (${match.id})`,
      'matches',
      match.id,
      'info',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.status(201).json({ match });
  });

  const handleUpdateMatch = (req: AuthedRequest, res: Response) => {
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const actor = req.user!;
    const body = req.body ?? {};
    if (typeof body.title === 'string' && body.title.trim()) match.title = body.title.trim().slice(0, 90);
    if (typeof body.categoryId === 'string' && db.categories.some((c) => c.id === body.categoryId)) {
      match.categoryId = body.categoryId;
    }
    if (typeof body.mode === 'string') match.mode = body.mode.trim();
    if (typeof body.map === 'string') match.map = body.map.trim();
    if (['Solo', 'Duo', 'Squad', '1v1', '2v2', '4v4'].includes(body.teamType)) {
      match.teamType = body.teamType;
    }
    if (body.entryFee !== undefined && Number.isFinite(Number(body.entryFee))) {
      match.entryFee = Math.max(0, Number(body.entryFee));
    }
    if (body.prizePool !== undefined && Number.isFinite(Number(body.prizePool))) {
      match.prizePool = Math.max(0, Number(body.prizePool));
    }
    if (body.perKill !== undefined && Number.isFinite(Number(body.perKill))) {
      match.perKill = Math.max(0, Number(body.perKill));
    }
    if (body.maxSlots !== undefined && Number.isFinite(Number(body.maxSlots))) {
      match.maxSlots = Math.max(match.filledSlots || 2, Math.min(100, Math.round(Number(body.maxSlots))));
    }
    if (typeof body.startTime === 'string') match.startTime = body.startTime.trim();
    if (typeof body.dateLabel === 'string') match.dateLabel = body.dateLabel.trim();
    if (typeof body.timeLabel === 'string') match.timeLabel = body.timeLabel.trim();
    if (typeof body.startsAt === 'string') match.startsAt = body.startsAt || undefined;
    if (['UPCOMING', 'ONGOING', 'RESULTS', 'CANCELLED'].includes(body.status)) {
      match.status = body.status;
    }
    if (typeof body.roomId === 'string') match.roomId = body.roomId.trim();
    if (typeof body.roomPassword === 'string') match.roomPassword = body.roomPassword.trim();
    if (typeof body.isPrivate === 'boolean') match.isPrivate = body.isPrivate;
    if (typeof body.inviteCode === 'string') {
      match.inviteCode = body.inviteCode.trim().toUpperCase();
    }

    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'MATCH_UPDATED',
      `Updated match "${match.title}" (${match.id})`,
      'matches',
      match.id,
      'info',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ match });
  };

  app.put('/api/admin/matches/:id', requireAdmin, handleUpdateMatch);
  app.patch('/api/admin/matches/:id', requireAdmin, handleUpdateMatch);

  app.post('/api/admin/matches/:id/cancel', requireAdmin, (req: AuthedRequest, res: Response) => {
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    if (match.status === 'CANCELLED') {
      res.status(409).json({ error: 'Match is already cancelled.' });
      return;
    }
    const actor = req.user!;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 160)
        : 'Cancelled by administrator';

    let refundedPlayers = 0;
    for (const joined of match.joinedUsers) {
      const player = db.users.find((u) => u.id === joined.userId);
      if (player && match.entryFee > 0) {
        player.depositedBalance = Number(((player.depositedBalance || 0) + match.entryFee).toFixed(2));
        player.balance = computeTotalBalance(player);
        player.coins = player.balance;
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: player.id,
          type: 'BONUS',
          amount: match.entryFee,
          title: `Refund: ${match.title}`,
          upiOrRef: `REFUND-${match.id}`,
          adminNote: reason,
          refunded: true,
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
        });
        refundedPlayers += 1;
      }
    }

    match.status = 'CANCELLED';
    match.cancelReason = reason;
    match.cancelledAt = new Date().toISOString();
    match.refundedCount = refundedPlayers;

    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'MATCH_CANCELLED',
      `Cancelled match "${match.title}" and refunded ${refundedPlayers} players (${reason})`,
      'matches',
      match.id,
      'critical',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ match, refundedPlayers });
  });

  app.delete('/api/admin/matches/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const idx = db.matches.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const match = db.matches[idx];
    const actor = req.user!;
    if (match.status === 'UPCOMING' && match.joinedUsers.length > 0 && match.entryFee > 0) {
      for (const joined of match.joinedUsers) {
        const player = db.users.find((u) => u.id === joined.userId);
        if (player) {
          player.depositedBalance = Number(
            ((player.depositedBalance || 0) + match.entryFee).toFixed(2),
          );
          player.balance = computeTotalBalance(player);
          player.coins = player.balance;
          db.transactions.unshift({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            userId: player.id,
            type: 'BONUS',
            amount: match.entryFee,
            title: `Refund: Removed match ${match.title}`,
            upiOrRef: `REFUND-${match.id}`,
            refunded: true,
            status: 'SUCCESS',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }
    db.matches.splice(idx, 1);
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'MATCH_DELETED',
      `Deleted match "${match.title}" (${match.id})`,
      'matches',
      match.id,
      'warn',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  app.post('/api/admin/matches/:id/results', requireAdmin, (req: AuthedRequest, res: Response) => {
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const actor = req.user!;
    const publish = req.body?.publish !== false;
    const rawResults = Array.isArray(req.body?.results) ? (req.body.results as MatchResultRow[]) : [];

    const existingRows = Array.isArray(match.results) ? match.results : [];
    const cleanedResults: MatchResultRow[] = rawResults
      .filter((r) => r && typeof r.playerName === 'string' && r.playerName.trim())
      .map((r, idx) => {
        const cleanName = r.playerName.trim();
        const prevCredited = existingRows.find(
          (er) =>
            (er.userId && r.userId && er.userId === r.userId) ||
            er.playerName.trim().toLowerCase() === cleanName.toLowerCase(),
        )?.prizeStatus;
        return {
          rank: Number.isFinite(Number(r.rank)) ? Math.max(1, Math.round(Number(r.rank))) : idx + 1,
          playerName: cleanName,
          userId: r.userId,
          kills: Math.max(0, Math.round(Number(r.kills || 0))),
          winning: Math.max(0, Number(Number(r.winning || 0).toFixed(2))),
          prizeStatus: (prevCredited === 'Credited' ? 'Credited' : 'Pending') as
            | 'Credited'
            | 'Pending',
        };
      })
      .sort((a, b) => a.rank - b.rank);

    match.results = cleanedResults;
    match.resultsStatus = publish ? 'PUBLISHED' : 'DRAFT';
    if (publish) {
      match.status = 'RESULTS';
      if (cleanedResults[0]) {
        match.winnerUsername = cleanedResults[0].playerName;
      }

      for (const row of cleanedResults) {
        if (row.prizeStatus === 'Credited') continue;
        const matchedJoin = match.joinedUsers.find(
          (j) =>
            (row.userId && j.userId === row.userId) ||
            j.inGameName.trim().toLowerCase() === row.playerName.toLowerCase() ||
            j.username.trim().toLowerCase() === row.playerName.toLowerCase(),
        );
        const player = matchedJoin
          ? db.users.find((u) => u.id === matchedJoin.userId)
          : db.users.find(
              (u) =>
                u.username.toLowerCase() === row.playerName.toLowerCase() ||
                (u.savedGameName || '').toLowerCase() === row.playerName.toLowerCase(),
            );
        if (player) {
          row.userId = player.id;
          if (row.winning > 0) {
            player.winningBalance = Number(((player.winningBalance || 0) + row.winning).toFixed(2));
            player.balance = computeTotalBalance(player);
            player.coins = player.balance;
            player.amountWon = Number(((player.amountWon || 0) + row.winning).toFixed(2));
            db.transactions.unshift({
              id: `tx-${crypto.randomUUID().slice(0, 8)}`,
              userId: player.id,
              type: 'WINNING',
              amount: row.winning,
              title: `Prize Won · ${match.title} (#${row.rank})`,
              upiOrRef: `WIN-${match.id}`,
              status: 'SUCCESS',
              createdAt: new Date().toISOString(),
            });
          }
          const statRow = db.matchStats.find(
            (s) => s.userId === player.id && s.matchId === match.id,
          );
          if (statRow) {
            statRow.won = row.winning;
          }
          row.prizeStatus = 'Credited';
        }
      }
      match.winnerPrizeStatus = 'Credited';
    }

    syncLeaderboardWithUsers();
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      publish ? 'MATCH_RESULTS_PUBLISHED' : 'MATCH_RESULTS_DRAFT',
      `${publish ? 'Published' : 'Saved draft'} results for "${match.title}" (${cleanedResults.length} rows)`,
      'matches',
      match.id,
      publish ? 'warn' : 'info',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ match });
  });

  // Deposits & UTR Management
  app.get('/api/admin/deposits', requireAdmin, (_req: Request, res: Response) => {
    res.json({ deposits: db.deposits || [] });
  });

  app.patch('/api/admin/deposits/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const dep = (db.deposits || []).find((d) => d.id === req.params.id);
    if (!dep) {
      res.status(404).json({ error: 'Deposit request not found.' });
      return;
    }
    if (dep.status !== 'Pending') {
      res.status(409).json({ error: `Deposit already ${dep.status}.` });
      return;
    }
    const actor = req.user!;
    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : '';
    const player = db.users.find((u) => u.id === dep.userId);

    dep.reviewedBy = actor.username;
    dep.updatedAt = new Date().toISOString();
    if (adminNote) dep.adminNote = adminNote;

    const matchingTx = db.transactions.find(
      (t) =>
        t.userId === dep.userId &&
        t.type === 'DEPOSIT' &&
        t.status === 'PENDING' &&
        t.upiOrRef === `UTR-${dep.utr}`,
    );

    if (action === 'approve') {
      dep.status = 'Approved';
      if (player) {
        if (!dep.testMode) {
          player.depositedBalance = Number(
            ((player.depositedBalance || 0) + Number(dep.coins || dep.amount)).toFixed(2),
          );
          player.balance = computeTotalBalance(player);
          player.coins = player.balance;
        }
        processPendingReferralTrigger(player.id, 'FIRST_DEPOSIT');
      }
      if (matchingTx) {
        matchingTx.status = 'SUCCESS';
        if (adminNote) matchingTx.adminNote = adminNote;
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'DEPOSIT_APPROVED',
        `Approved deposit ₹${dep.amount} (${dep.coins} coins, UTR ${dep.utr}) for ${dep.username}`,
        'deposits',
        dep.id,
        'warn',
      );
    } else {
      dep.status = 'Rejected';
      if (matchingTx) {
        matchingTx.status = 'REJECTED';
        matchingTx.adminNote = adminNote || 'Rejected after UTR verification';
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'DEPOSIT_REJECTED',
        `Rejected deposit ₹${dep.amount} (UTR ${dep.utr}) for ${dep.username}`,
        'deposits',
        dep.id,
        'info',
      );
    }

    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ deposit: dep });
  });

  // Withdrawals Management
  app.get('/api/admin/withdrawals', requireAdmin, (_req: Request, res: Response) => {
    res.json({ withdrawals: db.withdrawals || [] });
  });

  app.patch('/api/admin/withdrawals/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const wdr = (db.withdrawals || []).find((w) => w.id === req.params.id);
    if (!wdr) {
      res.status(404).json({ error: 'Withdrawal request not found.' });
      return;
    }
    if (wdr.status !== 'Pending') {
      res.status(409).json({ error: `Withdrawal already ${wdr.status}.` });
      return;
    }
    const actor = req.user!;
    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : '';
    const player = db.users.find((u) => u.id === wdr.userId);

    wdr.reviewedBy = actor.username;
    wdr.updatedAt = new Date().toISOString();
    if (adminNote) wdr.adminNote = adminNote;

    const matchingTx = db.transactions.find(
      (t) =>
        t.userId === wdr.userId &&
        t.type === 'WITHDRAW' &&
        t.status === 'PENDING' &&
        Number(t.amount) === Number(wdr.amount),
    );

    if (action === 'approve') {
      wdr.status = 'Approved';
      if (matchingTx) {
        matchingTx.status = 'SUCCESS';
        if (adminNote) matchingTx.adminNote = adminNote;
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'WITHDRAWAL_APPROVED',
        `Approved withdrawal ₹${wdr.amount} (${wdr.method}) for ${wdr.username}`,
        'withdrawals',
        wdr.id,
        'warn',
      );
    } else {
      wdr.status = 'Rejected';
      wdr.refunded = true;
      if (player) {
        player.winningBalance = Number(((player.winningBalance || 0) + wdr.amount).toFixed(2));
        player.balance = computeTotalBalance(player);
        player.coins = player.balance;
      }
      if (matchingTx) {
        matchingTx.status = 'REJECTED';
        matchingTx.refunded = true;
        matchingTx.adminNote = adminNote || 'Rejected & refunded to Winning Balance';
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'WITHDRAWAL_REJECTED',
        `Rejected & refunded withdrawal ₹${wdr.amount} for ${wdr.username}`,
        'withdrawals',
        wdr.id,
        'info',
      );
    }

    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ withdrawal: wdr });
  });

  // App Settings & User-Facing Content
  app.get('/api/admin/settings', requireAdmin, (_req: Request, res: Response) => {
    res.json({ settings: getActiveSettings() });
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res: Response) => {
    const actor = req.user!;
    const current = getActiveSettings();
    const patch = req.body ?? {};
    const next: AppControlSettings = {
      ...current,
      ...(typeof patch.maintenanceMode === 'boolean' ? { maintenanceMode: patch.maintenanceMode } : {}),
      ...(typeof patch.maintenanceMessage === 'string'
        ? { maintenanceMessage: patch.maintenanceMessage.slice(0, 300) }
        : {}),
      ...(typeof patch.registrationsEnabled === 'boolean'
        ? { registrationsEnabled: patch.registrationsEnabled }
        : {}),
      ...(typeof patch.guestLoginEnabled === 'boolean'
        ? { guestLoginEnabled: patch.guestLoginEnabled }
        : {}),
      ...(typeof patch.testMode === 'boolean' ? { testMode: patch.testMode } : {}),
      ...(Number.isFinite(Number(patch.minWithdrawal))
        ? { minWithdrawal: Math.max(1, Number(patch.minWithdrawal)) }
        : {}),
      ...(Number.isFinite(Number(patch.maxWithdrawal))
        ? { maxWithdrawal: Math.max(10, Number(patch.maxWithdrawal)) }
        : {}),
      ...(Number.isFinite(Number(patch.minAddCoins))
        ? { minAddCoins: Math.max(1, Number(patch.minAddCoins)) }
        : {}),
      ...(Number.isFinite(Number(patch.maxAddCoins))
        ? { maxAddCoins: Math.max(10, Number(patch.maxAddCoins)) }
        : {}),
      ...(Number.isFinite(Number(patch.coinsPerRupee))
        ? { coinsPerRupee: Math.max(0.1, Number(patch.coinsPerRupee)) }
        : {}),
      ...(Array.isArray(patch.coinPackages)
        ? {
            coinPackages: patch.coinPackages
              .map((n: unknown) => Number(n))
              .filter((n: number) => Number.isFinite(n) && n > 0),
          }
        : {}),
      ...(typeof patch.merchantUpiId === 'string' ? { merchantUpiId: patch.merchantUpiId.trim() } : {}),
      ...(typeof patch.upiLabel === 'string' ? { upiLabel: patch.upiLabel.trim() } : {}),
      ...(typeof patch.customQrUrl === 'string' ? { customQrUrl: patch.customQrUrl.trim() } : {}),
      ...(typeof patch.upiInstructions === 'string'
        ? { upiInstructions: patch.upiInstructions.trim() }
        : {}),
      ...(typeof patch.supportEmail === 'string' ? { supportEmail: patch.supportEmail.trim() } : {}),
      ...(typeof patch.supportTelegram === 'string'
        ? { supportTelegram: patch.supportTelegram.trim() }
        : {}),
      ...(typeof patch.supportAddress === 'string'
        ? { supportAddress: patch.supportAddress.trim() }
        : {}),
      ...(typeof patch.supportHours === 'string' ? { supportHours: patch.supportHours.trim() } : {}),
      ...(typeof patch.referralEnabled === 'boolean' ? { referralEnabled: patch.referralEnabled } : {}),
      ...(Number.isFinite(Number(patch.referralFriendBonus))
        ? { referralFriendBonus: Math.max(0, Number(patch.referralFriendBonus)) }
        : {}),
      ...(Number.isFinite(Number(patch.referralOwnerBonus))
        ? { referralOwnerBonus: Math.max(0, Number(patch.referralOwnerBonus)) }
        : {}),
      ...(patch.referralRewardTrigger === 'SIGNUP' ||
      patch.referralRewardTrigger === 'FIRST_JOIN' ||
      patch.referralRewardTrigger === 'FIRST_DEPOSIT'
        ? { referralRewardTrigger: patch.referralRewardTrigger }
        : {}),
      ...(Number.isFinite(Number(patch.maxReferralsPerUser))
        ? { maxReferralsPerUser: Math.max(1, Math.round(Number(patch.maxReferralsPerUser))) }
        : {}),
      ...(typeof patch.referralHeadline === 'string'
        ? { referralHeadline: patch.referralHeadline.trim() }
        : {}),
      ...(typeof patch.referralSubheadline === 'string'
        ? { referralSubheadline: patch.referralSubheadline.trim() }
        : {}),
      ...(typeof patch.promoChallengeEnabled === 'boolean'
        ? { promoChallengeEnabled: patch.promoChallengeEnabled }
        : {}),
      ...(Number.isFinite(Number(patch.promoChallengeReward))
        ? { promoChallengeReward: Math.max(0, Number(patch.promoChallengeReward)) }
        : {}),
      ...(patch.aboutContent && typeof patch.aboutContent === 'object'
        ? {
            aboutContent: {
              headline:
                typeof patch.aboutContent.headline === 'string'
                  ? patch.aboutContent.headline.trim()
                  : current.aboutContent!.headline,
              body:
                typeof patch.aboutContent.body === 'string'
                  ? patch.aboutContent.body.trim()
                  : current.aboutContent!.body,
            },
          }
        : {}),
      ...(patch.termsContent && typeof patch.termsContent === 'object'
        ? {
            termsContent: {
              lastUpdated:
                typeof patch.termsContent.lastUpdated === 'string'
                  ? patch.termsContent.lastUpdated.trim()
                  : new Date().toISOString().slice(0, 10),
              sections: Array.isArray(patch.termsContent.sections)
                ? patch.termsContent.sections
                    .map((s: unknown) => String(s).trim())
                    .filter((s: string) => s.length > 0)
                : current.termsContent!.sections,
            },
          }
        : {}),
      ...(patch.leaderboardConfig && typeof patch.leaderboardConfig === 'object'
        ? {
            leaderboardConfig: {
              enabled:
                typeof patch.leaderboardConfig.enabled === 'boolean'
                  ? patch.leaderboardConfig.enabled
                  : current.leaderboardConfig!.enabled,
              sortBy:
                patch.leaderboardConfig.sortBy === 'kills' ||
                patch.leaderboardConfig.sortBy === 'matches' ||
                patch.leaderboardConfig.sortBy === 'winnings'
                  ? patch.leaderboardConfig.sortBy
                  : current.leaderboardConfig!.sortBy,
              seasonLabel:
                typeof patch.leaderboardConfig.seasonLabel === 'string'
                  ? patch.leaderboardConfig.seasonLabel.trim()
                  : current.leaderboardConfig!.seasonLabel,
            },
          }
        : {}),
    };

    db.appSettings = next;
    syncLeaderboardWithUsers();
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'SETTINGS_UPDATED',
      'Updated application settings / rules / payment configuration',
      'appSettings',
      'global',
      'warn',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    res.json({ settings: next });
  });

  // Categories CRUD
  app.get('/api/admin/categories', requireAdmin, (_req: Request, res: Response) => {
    res.json({ categories: db.categories });
  });

  app.post('/api/admin/categories', requireAdmin, (req: AuthedRequest, res: Response) => {
    const actor = req.user!;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (title.length < 2) {
      res.status(400).json({ error: 'Category title is required.' });
      return;
    }
    const cat: TournamentCategory = {
      id: `cat-${crypto.randomUUID().slice(0, 6)}`,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: title.toUpperCase(),
      shortTag: typeof req.body?.shortTag === 'string' ? req.body.shortTag.trim() : 'Custom Mode',
      accentGradient:
        typeof req.body?.accentGradient === 'string' && req.body.accentGradient.trim()
          ? req.body.accentGradient.trim()
          : 'from-cyan-500/80 via-blue-700/60 to-zinc-950',
      artVariant: ['battle', 'headshot', 'yellow', 'promo'].includes(req.body?.artVariant)
        ? req.body.artVariant
        : 'battle',
      badgeLabel:
        typeof req.body?.badgeLabel === 'string' && req.body.badgeLabel.trim()
          ? req.body.badgeLabel.trim()
          : 'FREE FIRE INDIA',
      isPrivateContest: Boolean(req.body?.isPrivateContest),
    };
    db.categories.push(cat);
    appendAuditLog(
      { uid: actor.id, role: actor.role || 'admin' },
      'CATEGORY_CREATED',
      `Created category ${cat.title}`,
      'categories',
      cat.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.status(201).json({ category: cat, categories: db.categories });
  });

  app.put('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const body = req.body ?? {};
    if (typeof body.title === 'string' && body.title.trim()) cat.title = body.title.trim().toUpperCase();
    if (typeof body.shortTag === 'string') cat.shortTag = body.shortTag.trim();
    if (typeof body.badgeLabel === 'string') cat.badgeLabel = body.badgeLabel.trim();
    if (['battle', 'headshot', 'yellow', 'promo'].includes(body.artVariant)) {
      cat.artVariant = body.artVariant;
    }
    if (typeof body.isPrivateContest === 'boolean') cat.isPrivateContest = body.isPrivateContest;
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ category: cat, categories: db.categories });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const idx = db.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const [removed] = db.categories.splice(idx, 1);
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'CATEGORY_DELETED',
      `Deleted category ${removed.title}`,
      'categories',
      removed.id,
      'warn',
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  // Banners CRUD
  app.get('/api/admin/banners', requireAdmin, (_req: Request, res: Response) => {
    res.json({ banners: db.banners || [] });
  });

  app.post('/api/admin/banners', requireAdmin, (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    const imageUrl =
      typeof body.imageUrl === 'string' && body.imageUrl.trim()
        ? body.imageUrl.trim()
        : '/src/assets/images/tourney_battle_art_1795319703104.jpg';
    const banner: BannerItem = {
      id: `ban-${crypto.randomUUID().slice(0, 8)}`,
      imageUrl,
      badgeText: typeof body.badgeText === 'string' ? body.badgeText.trim() : 'FEATURED',
      title: typeof body.title === 'string' ? body.title.trim() : 'ZoneX Arena Featured',
      subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim() : '',
      targetMatchId: typeof body.targetMatchId === 'string' ? body.targetMatchId.trim() : '',
      active: body.active !== false,
    };
    db.banners = db.banners || [];
    db.banners.unshift(banner);
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'BANNER_CREATED',
      `Created banner "${banner.title}"`,
      'banners',
      banner.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.status(201).json({ banner, banners: db.banners });
  });

  app.patch('/api/admin/banners/:id', requireAdmin, (req: Request, res: Response) => {
    const banner = (db.banners || []).find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ error: 'Banner not found.' });
      return;
    }
    const body = req.body ?? {};
    if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) banner.imageUrl = body.imageUrl.trim();
    if (typeof body.badgeText === 'string') banner.badgeText = body.badgeText.trim();
    if (typeof body.title === 'string') banner.title = body.title.trim();
    if (typeof body.subtitle === 'string') banner.subtitle = body.subtitle.trim();
    if (typeof body.targetMatchId === 'string') banner.targetMatchId = body.targetMatchId.trim();
    if (typeof body.active === 'boolean') banner.active = body.active;
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ banner });
  });

  app.delete('/api/admin/banners/:id', requireAdmin, (req: Request, res: Response) => {
    const before = (db.banners || []).length;
    db.banners = (db.banners || []).filter((b) => b.id !== req.params.id);
    if (db.banners.length === before) {
      res.status(404).json({ error: 'Banner not found.' });
      return;
    }
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  // Announcements CRUD
  app.get('/api/admin/announcements', requireAdmin, (_req: Request, res: Response) => {
    res.json({ announcements: db.announcements });
  });

  app.post('/api/admin/announcements', requireAdmin, (req: AuthedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (title.length < 3 || body.length < 3) {
      res.status(400).json({ error: 'Announcement title and body are required.' });
      return;
    }
    const item: AnnouncementItem = {
      id: `ann-${crypto.randomUUID().slice(0, 8)}`,
      title,
      body,
      category: typeof req.body?.category === 'string' ? req.body.category.trim() : undefined,
      date: new Date().toISOString().slice(0, 10),
      pinned: Boolean(req.body?.pinned),
    };
    db.announcements.unshift(item);
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'ANNOUNCEMENT_PUBLISHED',
      `Published announcement "${item.title}"`,
      'announcements',
      item.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.status(201).json({ announcement: item });
  });

  app.patch('/api/admin/announcements/:id', requireAdmin, (req: Request, res: Response) => {
    const ann = db.announcements.find((a) => a.id === req.params.id);
    if (!ann) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) ann.title = req.body.title.trim();
    if (typeof req.body?.body === 'string' && req.body.body.trim()) ann.body = req.body.body.trim();
    if (typeof req.body?.pinned === 'boolean') ann.pinned = req.body.pinned;
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ announcement: ann });
  });

  app.delete('/api/admin/announcements/:id', requireAdmin, (req: Request, res: Response) => {
    const before = db.announcements.length;
    db.announcements = db.announcements.filter((a) => a.id !== req.params.id);
    if (db.announcements.length === before) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  // Notifications CRUD
  app.get('/api/admin/notifications', requireAdmin, (_req: Request, res: Response) => {
    res.json({ notifications: db.notifications || [] });
  });

  app.post('/api/admin/notifications', requireAdmin, (req: AuthedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const targetUserId =
      typeof req.body?.targetUserId === 'string' && req.body.targetUserId.trim()
        ? req.body.targetUserId.trim()
        : 'ALL';
    if (title.length < 2 || body.length < 3) {
      res.status(400).json({ error: 'Notification title and message are required.' });
      return;
    }
    const notif: AppNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      title,
      body,
      targetUserId,
      createdAt: new Date().toISOString(),
    };
    db.notifications = db.notifications || [];
    db.notifications.unshift(notif);
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'NOTIFICATION_SENT',
      `Sent notification "${notif.title}" to ${targetUserId}`,
      'notifications',
      notif.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.status(201).json({ notification: notif });
  });

  app.delete('/api/admin/notifications/:id', requireAdmin, (req: Request, res: Response) => {
    const before = (db.notifications || []).length;
    db.notifications = (db.notifications || []).filter((n) => n.id !== req.params.id);
    if (db.notifications.length === before) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  // Support Tickets
  app.get('/api/admin/tickets', requireAdmin, (_req: Request, res: Response) => {
    res.json({ tickets: db.tickets || [] });
  });

  app.patch('/api/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const ticket = (db.tickets || []).find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    if (req.body?.status === 'Open' || req.body?.status === 'Resolved') {
      ticket.status = req.body.status;
    }
    if (typeof req.body?.adminReply === 'string') {
      ticket.adminReply = req.body.adminReply.trim().slice(0, 1000);
    }
    ticket.updatedAt = new Date().toISOString();
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'TICKET_UPDATED',
      `Updated ticket "${ticket.subject}" -> ${ticket.status}`,
      'tickets',
      ticket.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ticket });
  });

  // Feedback Moderation
  app.get('/api/admin/feedbacks', requireAdmin, (_req: Request, res: Response) => {
    res.json({ feedbacks: db.feedbacks });
  });

  app.delete('/api/admin/feedbacks/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const before = db.feedbacks.length;
    db.feedbacks = db.feedbacks.filter((f) => f.id !== req.params.id);
    if (db.feedbacks.length === before) {
      res.status(404).json({ error: 'Feedback not found.' });
      return;
    }
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'FEEDBACK_DELETED',
      `Removed feedback ${req.params.id}`,
      'feedbacks',
      req.params.id,
    );
    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ ok: true });
  });

  // YouTube Shorts Promo Challenges & Promo Codes
  app.get('/api/admin/promos', requireAdmin, (_req: Request, res: Response) => {
    const promos = (db.promoSubmissions || []).map((p) => ({
      ...p,
      username: p.username || db.users.find((u) => u.id === p.userId)?.username || p.userId,
    }));
    res.json({ promos });
  });

  app.patch('/api/admin/promos/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const promo = db.promoSubmissions.find((p) => p.id === req.params.id);
    if (!promo) {
      res.status(404).json({ error: 'Promo submission not found.' });
      return;
    }
    if (promo.status !== 'UNDER_REVIEW') {
      res.status(409).json({ error: `Promo already ${promo.status}.` });
      return;
    }
    const actor = req.user!;
    const settings = getActiveSettings();
    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    const reward = Math.max(
      0,
      Number(req.body?.rewardAmount ?? settings.promoChallengeReward ?? 250),
    );
    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : '';
    promo.reviewedAt = new Date().toISOString();
    if (adminNote) promo.adminNote = adminNote;

    if (action === 'approve') {
      promo.status = 'APPROVED';
      promo.rewardAmount = reward;
      const player = db.users.find((u) => u.id === promo.userId);
      if (player && reward > 0) {
        player.bonusBalance = Number(((player.bonusBalance || 0) + reward).toFixed(2));
        player.balance = computeTotalBalance(player);
        player.coins = player.balance;
        db.transactions.unshift({
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          userId: player.id,
          type: 'BONUS',
          amount: reward,
          title: `YT Shorts Challenge Reward (${promo.channelName})`,
          upiOrRef: `YTPROMO-${promo.id}`,
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
        });
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'PROMO_APPROVED',
        `Approved YT promo by ${promo.channelName} and credited ₹${reward}`,
        'promoSubmissions',
        promo.id,
        'warn',
      );
    } else {
      promo.status = 'REJECTED';
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'PROMO_REJECTED',
        `Rejected YT promo by ${promo.channelName}`,
        'promoSubmissions',
        promo.id,
      );
    }

    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ promo });
  });

  app.get('/api/admin/promo-codes', requireAdmin, (_req: Request, res: Response) => {
    res.json({ promoCodes: db.promoCodes || [] });
  });

  app.post('/api/admin/promo-codes', requireAdmin, (req: AuthedRequest, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().slice(0, 24) : '';
    const rewardAmount = Number(req.body?.rewardAmount);
    const maxUses = Math.max(1, Math.round(Number(req.body?.maxUses || 100)));
    const rewardWallet =
      req.body?.rewardWallet === 'depositedBalance' || req.body?.rewardWallet === 'winningBalance'
        ? req.body.rewardWallet
        : 'bonusBalance';

    if (code.length < 3 || !Number.isFinite(rewardAmount) || rewardAmount <= 0) {
      res.status(400).json({ error: 'Valid promo code (min 3 chars) and positive reward are required.' });
      return;
    }
    db.promoCodes = db.promoCodes || [];
    if (db.promoCodes.some((p) => p.code.toUpperCase() === code)) {
      res.status(409).json({ error: 'A promo code with this code already exists.' });
      return;
    }
    const item: PromoCodeItem = {
      id: `pcode-${crypto.randomUUID().slice(0, 8)}`,
      code,
      rewardAmount: Number(rewardAmount.toFixed(2)),
      rewardWallet,
      maxUses,
      usedCount: 0,
      usedByUserIds: [],
      active: req.body?.active !== false,
      description: typeof req.body?.description === 'string' ? req.body.description.trim() : '',
      expiresAt: typeof req.body?.expiresAt === 'string' && req.body.expiresAt ? req.body.expiresAt : undefined,
      createdAt: new Date().toISOString(),
    };
    db.promoCodes.unshift(item);
    appendAuditLog(
      { uid: req.user!.id, role: req.user!.role || 'admin' },
      'PROMO_CODE_CREATED',
      `Created promo code ${item.code} (₹${item.rewardAmount}, max ${item.maxUses})`,
      'promoCodes',
      item.id,
    );
    saveDatabase();
    res.status(201).json({ promoCode: item });
  });

  app.patch('/api/admin/promo-codes/:id', requireAdmin, (req: Request, res: Response) => {
    const item = (db.promoCodes || []).find((p) => p.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Promo code not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') item.active = req.body.active;
    if (Number.isFinite(Number(req.body?.maxUses))) {
      item.maxUses = Math.max(item.usedCount, Math.round(Number(req.body.maxUses)));
    }
    if (Number.isFinite(Number(req.body?.rewardAmount))) {
      item.rewardAmount = Math.max(1, Number(req.body.rewardAmount));
    }
    saveDatabase();
    res.json({ promoCode: item });
  });

  app.delete('/api/admin/promo-codes/:id', requireAdmin, (req: Request, res: Response) => {
    const before = (db.promoCodes || []).length;
    db.promoCodes = (db.promoCodes || []).filter((p) => p.id !== req.params.id);
    if (db.promoCodes.length === before) {
      res.status(404).json({ error: 'Promo code not found.' });
      return;
    }
    saveDatabase();
    res.json({ ok: true });
  });

  // Referral Management & Fraud Controls
  app.get('/api/admin/referrals', requireAdmin, (_req: Request, res: Response) => {
    const records = db.referrals || [];
    res.json({
      referrals: records,
      summary: {
        total: records.length,
        credited: records.filter((r) => r.status === 'Credited').length,
        pending: records.filter((r) => r.status === 'Pending').length,
        flagged: records.filter((r) => r.status === 'Flagged').length,
        revoked: records.filter((r) => r.status === 'Revoked').length,
      },
    });
  });

  app.patch('/api/admin/referrals/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const record = (db.referrals || []).find((r) => r.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Referral record not found.' });
      return;
    }
    const actor = req.user!;
    const action = req.body?.action;
    if (action === 'credit') {
      if (record.status === 'Credited') {
        res.status(409).json({ error: 'Referral already credited.' });
        return;
      }
      record.status = 'Pending';
      creditReferralRecord(record);
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'REFERRAL_CREDITED',
        `Manually credited referral ${record.id} (${record.referrerUsername} -> ${record.referredUsername})`,
        'referrals',
        record.id,
        'warn',
      );
    } else if (action === 'flag') {
      record.status = 'Flagged';
      record.flagReason =
        typeof req.body?.flagReason === 'string' && req.body.flagReason.trim()
          ? req.body.flagReason.trim()
          : 'Flagged by administrator for suspicious activity';
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'REFERRAL_FLAGGED',
        `Flagged referral ${record.id}: ${record.flagReason}`,
        'referrals',
        record.id,
        'warn',
      );
    } else if (action === 'revoke') {
      if (record.status === 'Credited') {
        const referrer = db.users.find((u) => u.id === record.referrerId);
        if (referrer) {
          referrer.bonusBalance = Math.max(
            0,
            Number(((referrer.bonusBalance || 0) - record.ownerBonus).toFixed(2)),
          );
          referrer.balance = computeTotalBalance(referrer);
          referrer.coins = referrer.balance;
          referrer.referredCount = Math.max(0, (referrer.referredCount || 1) - 1);
          referrer.referralEarnings = Math.max(
            0,
            Number(((referrer.referralEarnings || 0) - record.ownerBonus).toFixed(2)),
          );
        }
      }
      record.status = 'Revoked';
      record.flagReason =
        typeof req.body?.flagReason === 'string' && req.body.flagReason.trim()
          ? req.body.flagReason.trim()
          : 'Revoked by administrator';
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'REFERRAL_REVOKED',
        `Revoked referral ${record.id} (${record.referrerUsername})`,
        'referrals',
        record.id,
        'critical',
      );
    } else {
      res.status(400).json({ error: 'Invalid referral action.' });
      return;
    }

    saveDatabase();
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ referral: record });
  });

  // Leaderboard Rules & Corrections
  app.get('/api/admin/leaderboard', requireAdmin, (_req: Request, res: Response) => {
    syncLeaderboardWithUsers();
    res.json({
      leaderboard: db.leaderboard,
      config: getActiveSettings().leaderboardConfig,
    });
  });

  app.patch('/api/admin/leaderboard', requireAdmin, (req: AuthedRequest, res: Response) => {
    const actor = req.user!;
    const body = req.body ?? {};
    if (body.action === 'upsert' && body.entry) {
      const e = body.entry as Partial<LeaderboardEntry>;
      const username = typeof e.username === 'string' ? e.username.trim() : '';
      if (!username) {
        res.status(400).json({ error: 'Username is required.' });
        return;
      }
      const existing = db.leaderboard.find(
        (item) => item.username.toLowerCase() === username.toLowerCase(),
      );
      if (existing) {
        if (Number.isFinite(Number(e.matches))) existing.matches = Math.max(0, Math.round(Number(e.matches)));
        if (Number.isFinite(Number(e.kills))) existing.kills = Math.max(0, Math.round(Number(e.kills)));
        if (Number.isFinite(Number(e.winnings))) existing.winnings = Math.max(0, Math.round(Number(e.winnings)));
        if (typeof e.tier === 'string' && e.tier.trim()) existing.tier = e.tier.trim();
        if (typeof e.gameId === 'string' && e.gameId.trim()) existing.gameId = e.gameId.trim();
      } else {
        db.leaderboard.push({
          rank: db.leaderboard.length + 1,
          username,
          gameId: (typeof e.gameId === 'string' && e.gameId.trim()) || username,
          matches: Math.max(0, Math.round(Number(e.matches || 0))),
          kills: Math.max(0, Math.round(Number(e.kills || 0))),
          winnings: Math.max(0, Math.round(Number(e.winnings || 0))),
          tier: typeof e.tier === 'string' && e.tier.trim() ? e.tier.trim() : 'Contender',
        });
      }
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'LEADERBOARD_CORRECTED',
        `Adjusted leaderboard entry for ${username}`,
        'leaderboard',
        username,
        'warn',
      );
    } else if (body.action === 'delete' && typeof body.username === 'string') {
      db.leaderboard = db.leaderboard.filter(
        (item) => item.username.toLowerCase() !== body.username.trim().toLowerCase(),
      );
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'LEADERBOARD_REMOVED',
        `Removed ${body.username} from leaderboard`,
        'leaderboard',
        body.username,
        'warn',
      );
    } else if (body.action === 'sync') {
      syncLeaderboardWithUsers();
      appendAuditLog(
        { uid: actor.id, role: actor.role || 'admin' },
        'LEADERBOARD_SYNCED',
        'Recalculated leaderboard ranks from live player stats',
        'leaderboard',
      );
    }

    syncLeaderboardWithUsers();
    saveDatabase();
    broadcastLiveEvent({ type: 'leaderboard:updated', leaderboard: db.leaderboard });
    broadcastLiveEvent({ type: 'bootstrap:updated' });
    res.json({ leaderboard: db.leaderboard });
  });

  // Audit Logs
  app.get('/api/admin/audit-logs', requireAdmin, (_req: Request, res: Response) => {
    res.json({ auditLogs: db.auditLogs || [] });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const portArgIdx = process.argv.indexOf('--port');
  const cliPort =
    portArgIdx !== -1 && process.argv[portArgIdx + 1]
      ? Number(process.argv[portArgIdx + 1])
      : Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1]);
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const port =
    (Number.isFinite(cliPort) && cliPort > 0 ? cliPort : 0) ||
    (!isProd ? (envPort && envPort !== nginxPort ? envPort : 3000) : envPort || 3000);

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });

  wss.on('error', (err) => {
    console.error('Live WebSocket server error:', err);
  });

  broadcastLiveEvent = (payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  wss.on('connection', (socket) => {
    syncLeaderboardWithUsers();
    socket.send(
      JSON.stringify({
        type: 'feed:init',
        feedbacks: db.feedbacks,
        recentWithdrawals: db.recentWithdrawals,
        leaderboard: db.leaderboard,
      }),
    );
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ZoneX Arena server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
