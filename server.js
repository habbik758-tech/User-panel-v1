// server.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import express from "express";
import { createServer as createHttpServer } from "http";
import { WebSocket, WebSocketServer } from "ws";
var DEFAULT_APP_SETTINGS = {
  maintenanceMode: false,
  maintenanceMessage: "ZoneX Arena servers are upgrading for smoother tournaments. Please check back shortly!",
  registrationsEnabled: true,
  minWithdrawal: 20,
  maxWithdrawal: 5e4,
  minAddCoins: 10,
  maxAddCoins: 1e4,
  coinsPerRupee: 1,
  coinPackages: [10, 20, 50, 100, 200, 500, 1e3],
  merchantUpiId: "chhatishx21@fam",
  upiLabel: "ZoneX Arena UPI",
  customQrUrl: "",
  upiInstructions: "Scan or pay via any UPI app, then enter your 12-digit UTR / Transaction ID and optional screenshot for verification.",
  supportEmail: "contactontelegramonly@xyz.com",
  supportTelegram: "https://t.me/+917854967349"
};
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.join(DATA_DIR, "skillclash-db.json");
var SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1e3;
var TEN_MINUTES_MS = 10 * 60 * 1e3;
function computeTotalBalance(user) {
  return Number(
    ((user.depositedBalance || 0) + (user.winningBalance || 0) + (user.bonusBalance || 0)).toFixed(2)
  );
}
function getSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) {
    return process.env.SESSION_SECRET.trim();
  }
  if (!db.sessionSecret) {
    db.sessionSecret = crypto.randomBytes(32).toString("hex");
    saveDatabase();
  }
  return db.sessionSecret;
}
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}
function verifyPassword(password, salt, storedHash) {
  const computed = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, "hex");
  if (computed.length !== target.length) return false;
  return crypto.timingSafeEqual(computed, target);
}
function createToken(userId) {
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
    expiresAt
  });
  saveDatabase();
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      jti: sessionId,
      iat: now,
      exp: expiresAt
    })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function parseVerifiedToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded.sub || !decoded.jti || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    const activeSession = (db.sessions || []).find(
      (s) => s.id === decoded.jti && s.userId === decoded.sub && s.expiresAt > Date.now()
    );
    if (!activeSession) {
      return null;
    }
    return { userId: decoded.sub, sessionId: decoded.jti };
  } catch {
    return null;
  }
}
function verifyToken(token) {
  return parseVerifiedToken(token)?.userId ?? null;
}
function revokeSessionByToken(token) {
  const parsed = parseVerifiedToken(token);
  if (!parsed || !Array.isArray(db.sessions)) return;
  const next = db.sessions.filter((s) => s.id !== parsed.sessionId);
  if (next.length !== db.sessions.length) {
    db.sessions = next;
    saveDatabase();
  }
}
function findUserByIdentifier(identifier) {
  const trimmed = identifier.trim();
  const lower = trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, "");
  const digitsNoZero = digits.replace(/^0+/, "");
  return db.users.find((u) => {
    if (u.username.trim().toLowerCase() === lower) return true;
    if (u.email && u.email.trim().toLowerCase() === lower) return true;
    if (digits.length >= 7 && u.mobile) {
      const userDigits = u.mobile.replace(/\D/g, "");
      const userDigitsNoZero = userDigits.replace(/^0+/, "");
      const fullUserDigits = `${(u.countryCode || "").replace(/\D/g, "")}${userDigitsNoZero}`;
      if (userDigits === digits || digitsNoZero.length >= 7 && userDigitsNoZero === digitsNoZero || fullUserDigits === digits) {
        return true;
      }
    }
    return false;
  });
}
function isValidImageDataUrl(val, maxLen = 38e4) {
  if (val.length > maxLen) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val);
}
function getActiveSettings() {
  return {
    ...DEFAULT_APP_SETTINGS,
    ...db.appSettings || {}
  };
}
function computeUserWinRate(user) {
  const userStats = db.matchStats.filter((s) => s.userId === user.id);
  const wonFromStats = userStats.filter((s) => Number(s.won) > 0).length;
  let wonFromResults = 0;
  let participatedInResults = 0;
  for (const match of db.matches) {
    if (match.status !== "RESULTS" || !Array.isArray(match.results) || match.results.length === 0) {
      continue;
    }
    const joinedEntry = match.joinedUsers.find((j) => j.userId === user.id);
    if (!joinedEntry) continue;
    participatedInResults += 1;
    const matchAliases = new Set(
      [joinedEntry.inGameName, user.username, user.savedGameName].filter((v) => typeof v === "string" && v.trim().length > 0).map((v) => v.trim().toLowerCase())
    );
    const userRows = match.results.filter(
      (r) => matchAliases.has((r.playerName || "").trim().toLowerCase())
    );
    if (userRows.some((r) => Number(r.winning) > 0 || r.rank === 1)) {
      wonFromResults += 1;
    }
  }
  const totalMatches = Math.max(user.matchesPlayed || 0, userStats.length, participatedInResults);
  if (totalMatches <= 0) return 0;
  let wonMatches = Math.max(wonFromStats, wonFromResults);
  if (wonMatches === 0 && (user.amountWon || 0) > 0) {
    if (typeof user.winRate === "number" && user.winRate > 0) {
      return Math.min(100, Math.max(0, Math.round(user.winRate)));
    }
    wonMatches = 1;
  }
  return Math.min(100, Math.max(0, Math.round(wonMatches / totalMatches * 100)));
}
function computeUserTotalKills(user) {
  let killsFromResults = 0;
  for (const match of db.matches) {
    if (match.status !== "RESULTS" || !Array.isArray(match.results) || match.results.length === 0) {
      continue;
    }
    const joinedEntry = match.joinedUsers.find((j) => j.userId === user.id);
    if (!joinedEntry) continue;
    const matchAliases = new Set(
      [joinedEntry.inGameName, user.username, user.savedGameName].filter((v) => typeof v === "string" && v.trim().length > 0).map((v) => v.trim().toLowerCase())
    );
    for (const r of match.results) {
      if (matchAliases.has((r.playerName || "").trim().toLowerCase())) {
        killsFromResults += Math.max(0, Math.round(Number(r.kills) || 0));
      }
    }
  }
  return Math.max(user.totalKilled || 0, killsFromResults);
}
function syncLeaderboardWithUsers() {
  for (const u of db.users) {
    u.totalKilled = computeUserTotalKills(u);
    u.winRate = computeUserWinRate(u);
    if (u.status === "Banned") continue;
    const tier = u.amountWon >= 2400 ? "Grandmaster" : u.amountWon >= 2200 ? "Heroic" : u.amountWon >= 2e3 ? "Diamond" : u.amountWon >= 500 ? "Platinum" : "Contender";
    if (u.matchesPlayed > 0 || u.totalKilled > 0 || u.amountWon > 0) {
      u.rankTitle = tier;
      u.level = Math.max(1, 1 + Math.floor(u.matchesPlayed / 5));
      const existing = db.leaderboard.find(
        (e) => e.username.toLowerCase() === u.username.toLowerCase() || e.playerUid && u.playerUid && e.playerUid === u.playerUid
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
          avatarUrl: u.avatarUrl
        });
      }
    }
  }
  db.leaderboard.sort(
    (a, b) => b.winnings - a.winnings || b.kills - a.kills || b.matches - a.matches
  );
  db.leaderboard = db.leaderboard.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}
function sanitizeUser(user) {
  const userStatCount = db.matchStats.filter((s) => s.userId === user.id).length;
  if (userStatCount > (user.matchesPlayed || 0)) {
    user.matchesPlayed = userStatCount;
  }
  user.totalKilled = computeUserTotalKills(user);
  user.winRate = computeUserWinRate(user);
  const { passwordHash: _ph, passwordSalt: _ps, isDemoAccount: _demo, playerUid: _puid, ...safe } = user;
  return safe;
}
function seedInitialState() {
  const demoSalt = crypto.randomBytes(16).toString("hex");
  const demoUser = {
    id: "user-chhatish",
    role: "player",
    status: "Active",
    firstName: "Chhatish",
    lastName: "Gamer",
    username: "chhatish.ff",
    countryCode: "+91",
    mobile: "9876543210",
    email: "chhatish@zonexarena.gg",
    referralCode: "",
    myReferralCode: "ZXCHH91",
    rankTitle: "Contender",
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
    language: "en",
    dateOfBirth: "",
    gender: "Male",
    avatarPreset: "emblem",
    savedGameName: "ChhatishFF",
    savedGameUid: "",
    referredCount: 0,
    referralEarnings: 0,
    passwordSalt: demoSalt,
    passwordHash: hashPassword(crypto.randomBytes(16).toString("hex"), demoSalt),
    isDemoAccount: true
  };
  const categories = [
    {
      id: "cat-battle-royale",
      slug: "battle-royale",
      title: "BATTLE ROYALE",
      shortTag: "48 Players \xB7 Full Map",
      accentGradient: "from-amber-500/80 via-orange-600/60 to-zinc-950",
      artVariant: "battle",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-ff-survival",
      slug: "ff-survival",
      title: "FF SURVIVAL",
      shortTag: "Last Man Standing",
      accentGradient: "from-cyan-500/80 via-blue-700/60 to-zinc-950",
      artVariant: "yellow",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-cs-lw-1v1",
      slug: "cs-lw-1v1",
      title: "CS/LW 1V1",
      shortTag: "1v1 Custom Room",
      accentGradient: "from-zinc-600/80 via-neutral-800/60 to-black",
      artVariant: "headshot",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-cs-lw-2v2",
      slug: "cs-lw-2v2",
      title: "CS/LW 2V2",
      shortTag: "Duo Clash Squad",
      accentGradient: "from-sky-500/80 via-indigo-800/60 to-zinc-950",
      artVariant: "headshot",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-10-only",
      slug: "10-only",
      title: "\u20B910 ONLY",
      shortTag: "Quick \u20B910 Entry",
      accentGradient: "from-emerald-500/80 via-teal-800/60 to-zinc-950",
      artVariant: "yellow",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-free-match",
      slug: "free-match",
      title: "FREE MATCH",
      shortTag: "\u20B90 Entry \xB7 Win Coins",
      accentGradient: "from-sky-400/80 via-cyan-800/60 to-zinc-950",
      artVariant: "battle",
      badgeLabel: "FREE FIRE INDIA"
    },
    {
      id: "cat-pvt-contest",
      slug: "pvt-contest",
      title: "PVT CONTEST",
      shortTag: "Custom Friend Rooms",
      accentGradient: "from-sky-500/80 via-slate-800/70 to-black",
      artVariant: "headshot",
      badgeLabel: "FREE FIRE INDIA",
      isPrivateContest: true
    }
  ];
  const matches = [
    {
      id: "match-br-101",
      categoryId: "cat-battle-royale",
      title: "SOLO \u2013 Per Kill + Top Prize | Ryden BAN",
      mode: "Har Players Ki Choice \u2013 Fast Withdrawal",
      map: "Bermuda",
      teamType: "Solo",
      entryFee: 7,
      prizePool: 310,
      perKill: 6,
      maxSlots: 48,
      filledSlots: 0,
      takenPositions: [],
      startTime: "Today \xB7 09:30 PM",
      status: "UPCOMING",
      roomId: "88410294",
      roomPassword: "SC48",
      joinedUsers: []
    },
    {
      id: "match-cs-1v1",
      categoryId: "cat-cs-lw-1v1",
      title: "CS / LW 1v1 Desert Eagle #402",
      mode: "Clash Squad \xB7 1v1",
      map: "Clash Arena",
      teamType: "1v1",
      entryFee: 10,
      prizePool: 18,
      perKill: 0,
      maxSlots: 2,
      filledSlots: 0,
      takenPositions: [],
      startTime: "Today \xB7 09:40 PM",
      status: "UPCOMING",
      roomId: "61904412",
      roomPassword: "DEAG",
      joinedUsers: []
    },
    {
      id: "match-free-001",
      categoryId: "cat-free-match",
      title: "Free Match Practice Arena #1001",
      mode: "Free Entry \xB7 Win Coins",
      map: "Bermuda",
      teamType: "Solo",
      entryFee: 0,
      prizePool: 100,
      perKill: 2,
      maxSlots: 48,
      filledSlots: 0,
      takenPositions: [],
      startTime: "Today \xB7 09:55 PM",
      status: "UPCOMING",
      roomId: "10293847",
      roomPassword: "FREE",
      joinedUsers: []
    },
    {
      id: "match-pvt-01",
      categoryId: "cat-pvt-contest",
      title: "Private 1v1 Duel Room #PVT1",
      mode: "Private Contest \xB7 FairPlay ON",
      map: "Iron Cage",
      teamType: "1v1",
      entryFee: 10,
      prizePool: 18,
      perKill: 0,
      maxSlots: 2,
      filledSlots: 0,
      takenPositions: [],
      startTime: "Open Now",
      status: "UPCOMING",
      roomId: "45019283",
      roomPassword: "PVT9",
      isPrivate: true,
      inviteCode: "ZX-PVT99",
      hostUsername: "devilyt",
      joinedUsers: []
    }
  ];
  const leaderboard = [
    { rank: 1, username: "@stormff", gameId: "STORM\u2022FF", matches: 96, kills: 342, winnings: 2812, tier: "Grandmaster" },
    { rank: 2, username: "rajib_boy_gamee", gameId: "RAJIB\u2022OP", matches: 84, kills: 298, winnings: 2441, tier: "Grandmaster" },
    { rank: 3, username: "flexerxi", gameId: "FLEXER\u2022XI", matches: 79, kills: 271, winnings: 2386, tier: "Heroic" },
    { rank: 4, username: "ironman11", gameId: "IRON\u202211", matches: 72, kills: 249, winnings: 2302, tier: "Heroic" },
    { rank: 5, username: "JERRYff..", gameId: "JERRY\u2022YT", matches: 69, kills: 241, winnings: 2287, tier: "Heroic" }
  ];
  const feedbacks = [
    {
      id: "fb-1",
      username: "GamingGuru",
      rating: 4,
      comment: "Good platform and clean rooms!",
      createdAt: new Date(Date.now() - 3600 * 1e3 * 5).toISOString()
    },
    {
      id: "fb-2",
      username: "devilyt",
      rating: 5,
      comment: "Instant UPI withdrawal & clean 1v1 custom rooms!",
      createdAt: new Date(Date.now() - 3600 * 1e3 * 14).toISOString()
    }
  ];
  const recentWithdrawals = [
    { id: "wd-1", username: "devilyt", amount: 250, verified: true, timeAgo: "2m ago" },
    { id: "wd-2", username: "raistar.sc", amount: 180, verified: true, timeAgo: "14m ago" },
    { id: "wd-3", username: "ankush_ff", amount: 120, verified: true, timeAgo: "29m ago" }
  ];
  const announcements = [
    {
      id: "ann-1",
      title: "Follow The Rules \u2192 Enjoy Fair Gameplay \u2666 ZoneX Arena = Safe, Secure & Trusted \u2666",
      body: "100% FairPlay anti-hack monitoring is active across all Battle Royale, Lone Wolf & Clash Squad rooms. Instant UPI payouts processed daily.",
      date: "2026-12-07",
      pinned: true
    },
    {
      id: "ann-2",
      title: "Create & Earn \u20B9250 YT Shorts Challenge",
      body: "Upload your ZoneX Arena gameplay or highlight clip on YouTube Shorts. Hit 5,000+ views and submit your link in the More tab to claim \u20B9250!",
      date: "2026-12-06"
    }
  ];
  const banners = [
    {
      id: "ban-featured-br",
      imageUrl: "/src/assets/images/tourney_battle_art_1795319703104.jpg",
      badgeText: "FEATURED MATCH",
      title: "BERMUDA SOLO MEGA POOL",
      subtitle: "Entry \u20B97 \xB7 Per Kill \u20B96 \xB7 Tap to jump right into the lobby",
      targetMatchId: "match-br-101",
      active: true
    }
  ];
  const notifications = [
    {
      id: "notif-welcome",
      title: "Welcome to ZoneX Arena!",
      body: "Join daily Battle Royale & Clash Squad tournaments. Room ID & Password unlock 10 mins before start.",
      targetUserId: "ALL",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  ];
  return {
    users: [demoUser],
    sessions: [],
    sessionSecret: crypto.randomBytes(32).toString("hex"),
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
    tickets: []
  };
}
function loadDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = seedInitialState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const seed = seedInitialState();
    const brandRegex = /SkillClash|SkillBattle/g;
    parsed.users = (parsed.users || []).map((u) => ({
      ...u,
      status: u.status === "Banned" ? "Banned" : "Active",
      role: u.role === "admin" ? "admin" : "player",
      depositedBalance: Number(u.depositedBalance || 0),
      winningBalance: Number(u.winningBalance || 0),
      bonusBalance: Number(u.bonusBalance || 0),
      coins: Number(u.coins || 0),
      payoutsCount: Number(u.payoutsCount || 0),
      totalWithdrawals: Number(u.totalWithdrawals || 0),
      balance: computeTotalBalance(u)
    }));
    parsed.categories = (parsed.categories?.length ? parsed.categories : seed.categories).map(
      (c) => c.id === "cat-giveaway-sc" ? { ...c, title: "GIVEAWAY X ZX", slug: "giveaway-x-zx" } : c
    );
    parsed.matches = (parsed.matches?.length ? parsed.matches : seed.matches).map((m) => ({
      ...m,
      title: m.title.replace(brandRegex, "ZoneX Arena"),
      inviteCode: m.inviteCode === "SC-PVT99" ? "ZX-PVT99" : m.inviteCode,
      joinedUsers: Array.isArray(m.joinedUsers) ? m.joinedUsers : []
    }));
    parsed.leaderboard = parsed.leaderboard?.length ? parsed.leaderboard : seed.leaderboard;
    parsed.matchStats = Array.isArray(parsed.matchStats) ? parsed.matchStats : [];
    parsed.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    parsed.deposits = Array.isArray(parsed.deposits) ? parsed.deposits : [];
    parsed.withdrawals = Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [];
    parsed.feedbacks = parsed.feedbacks?.length ? parsed.feedbacks : seed.feedbacks;
    parsed.recentWithdrawals = parsed.recentWithdrawals?.length ? parsed.recentWithdrawals : seed.recentWithdrawals;
    parsed.announcements = (parsed.announcements?.length ? parsed.announcements : seed.announcements).map(
      (a) => ({
        ...a,
        title: a.title.replace(brandRegex, "ZoneX Arena"),
        body: a.body.replace(brandRegex, "ZoneX Arena")
      })
    );
    parsed.banners = (parsed.banners?.length ? parsed.banners : seed.banners || []).map(
      (b) => b.imageUrl?.startsWith("/assets/images/") ? { ...b, imageUrl: b.imageUrl.replace("/assets/images/", "/src/assets/images/") } : b
    );
    parsed.notifications = (parsed.notifications?.length ? parsed.notifications : seed.notifications || []).map((n) => ({
      ...n,
      title: n.title.replace(brandRegex, "ZoneX Arena"),
      body: n.body.replace(brandRegex, "ZoneX Arena")
    }));
    parsed.promoSubmissions = Array.isArray(parsed.promoSubmissions) ? parsed.promoSubmissions : [];
    parsed.tickets = Array.isArray(parsed.tickets) ? parsed.tickets : [];
    parsed.sessions = Array.isArray(parsed.sessions) ? parsed.sessions.filter((s) => s && typeof s.expiresAt === "number" && s.expiresAt > Date.now()) : [];
    parsed.appSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...parsed.appSettings || {}
    };
    if (!parsed.sessionSecret) {
      parsed.sessionSecret = crypto.randomBytes(32).toString("hex");
    }
    return parsed;
  } catch {
    const initial = seedInitialState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
}
var db = loadDatabase();
syncLeaderboardWithUsers();
function saveDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_FILE);
}
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const token = header.slice(7).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired session" });
    return;
  }
  const found = db.users.find((u) => u.id === userId);
  if (!found) {
    res.status(401).json({ error: "Account not found" });
    return;
  }
  if (found.status === "Banned" && found.role !== "admin") {
    res.status(403).json({ error: "Your account has been suspended." });
    return;
  }
  req.user = found;
  next();
}
function optionalAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    const userId = verifyToken(header.slice(7).trim());
    if (userId) {
      req.user = db.users.find((u) => u.id === userId);
    }
  }
  next();
}
function parseIstStartTimeMs(match) {
  if (match.startsAt) {
    const ms = new Date(match.startsAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  const combined = match.dateLabel && match.timeLabel ? `${match.dateLabel} \xB7 ${match.timeLabel}` : match.startTime;
  const dmyMatch = combined.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*[·•-]?\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i
  );
  if (dmyMatch) {
    const [, dd, mm, yyyy, hhRaw, minStr, ampm] = dmyMatch;
    let hh = Number(hhRaw);
    if (ampm.toLowerCase() === "pm" && hh < 12) hh += 12;
    if (ampm.toLowerCase() === "am" && hh === 12) hh = 0;
    const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}T${String(hh).padStart(2, "0")}:${minStr}:00+05:30`;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  const todayMatch = combined.match(/^Today\s*[·•-]?\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (todayMatch) {
    const [, hhRaw, minStr, ampm] = todayMatch;
    let hh = Number(hhRaw);
    if (ampm.toLowerCase() === "pm" && hh < 12) hh += 12;
    if (ampm.toLowerCase() === "am" && hh === 12) hh = 0;
    const istDateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(/* @__PURE__ */ new Date());
    const iso = `${istDateParts}T${String(hh).padStart(2, "0")}:${minStr}:00+05:30`;
    const ms = new Date(iso).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}
function sanitizeMatchesForUser(matches, userId) {
  const now = Date.now();
  return matches.map((m) => {
    const hasJoined = Boolean(userId && m.joinedUsers.some((j) => j.userId === userId));
    const isInstantPrivate = Boolean(m.isPrivate || m.startTime === "Open Now");
    const startsMs = isInstantPrivate ? null : parseIstStartTimeMs(m);
    const revealMs = startsMs !== null ? startsMs - TEN_MINUTES_MS : null;
    const isRevealWindowOpen = isInstantPrivate || m.status !== "UPCOMING" || revealMs === null || now >= revealMs;
    const roomRevealed = hasJoined && isRevealWindowOpen;
    return {
      ...m,
      startsAt: startsMs !== null ? new Date(startsMs).toISOString() : m.startsAt,
      revealAt: revealMs !== null ? new Date(revealMs).toISOString() : void 0,
      roomRevealed,
      roomId: roomRevealed ? m.roomId : hasJoined ? "Reveals 10m before" : "Join to Reveal",
      roomPassword: roomRevealed ? m.roomPassword : "\u2022\u2022\u2022\u2022"
    };
  });
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  let broadcastLiveEvent = () => {
  };
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "zonex-arena", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.post("/api/auth/logout", (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith("Bearer ")) {
      revokeSessionByToken(header.slice(7).trim());
    }
    res.json({ ok: true });
  });
  app.post("/api/auth/register", (req, res) => {
    const settings = getActiveSettings();
    if (!settings.registrationsEnabled) {
      res.status(403).json({ error: "New player registrations are temporarily paused." });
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
      inGameName
    } = req.body ?? {};
    if (typeof firstName !== "string" || typeof username !== "string" || typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({ error: "Name, Username, Email, and Password are required." });
      return;
    }
    const cleanFirst = firstName.trim().slice(0, 40);
    const cleanLast = (typeof lastName === "string" ? lastName.trim() : "Player").slice(0, 40);
    const cleanUser = username.trim().slice(0, 40);
    const cleanEmail = email.trim().toLowerCase().slice(0, 120);
    const cleanMobile = typeof mobile === "string" ? mobile.replace(/\D/g, "").slice(0, 15) : "";
    const cleanIgn = typeof inGameName === "string" && inGameName.trim().length >= 2 ? inGameName.trim().slice(0, 30) : cleanUser;
    if (!cleanFirst || cleanUser.length < 2) {
      res.status(400).json({ error: "Please enter a valid Name and Username." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }
    if (db.users.some(
      (u) => u.username.toLowerCase() === cleanUser.toLowerCase() || u.email.toLowerCase() === cleanEmail
    )) {
      res.status(409).json({ error: "An account with this username or email already exists." });
      return;
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const newUser = {
      id: `user-${crypto.randomUUID().slice(0, 10)}`,
      role: "player",
      status: "Active",
      firstName: cleanFirst,
      lastName: cleanLast,
      username: cleanUser,
      countryCode: typeof countryCode === "string" ? countryCode.slice(0, 8) : "+91",
      mobile: cleanMobile,
      email: cleanEmail,
      referralCode: typeof referralCode === "string" ? referralCode.trim().slice(0, 32) : "",
      myReferralCode: `ZX${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      rankTitle: "Contender",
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
      language: "en",
      dateOfBirth: "",
      gender: "Male",
      avatarPreset: "emblem",
      savedGameName: cleanIgn,
      savedGameUid: "",
      referredCount: 0,
      referralEarnings: 0,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt)
    };
    db.users.push(newUser);
    saveDatabase();
    const token = createToken(newUser.id);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });
  app.post("/api/auth/login", (req, res) => {
    const { identifier, password } = req.body ?? {};
    if (typeof identifier !== "string" || typeof password !== "string") {
      res.status(400).json({ error: "Identifier and password are required." });
      return;
    }
    const found = findUserByIdentifier(identifier);
    if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
      res.status(401).json({ error: "Invalid credentials. Please check and try again." });
      return;
    }
    if (found.status === "Banned" && found.role !== "admin") {
      res.status(403).json({ error: "Your account has been suspended." });
      return;
    }
    const token = createToken(found.id);
    res.json({ token, user: sanitizeUser(found) });
  });
  app.post("/api/auth/guest", (_req, res) => {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const salt = crypto.randomBytes(16).toString("hex");
    const guestUser = {
      id: `user-temp-${crypto.randomUUID().slice(0, 10)}`,
      role: "player",
      status: "Active",
      firstName: "Guest",
      lastName: suffix,
      username: `temp_${suffix.toLowerCase()}`,
      countryCode: "+91",
      mobile: "",
      email: `temp_${suffix.toLowerCase()}@temp.zonexarena.local`,
      referralCode: "",
      myReferralCode: `ZXTMP${suffix.slice(0, 4)}`,
      rankTitle: "Temporary Player",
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
      language: "en",
      dateOfBirth: "",
      gender: "Male",
      avatarPreset: "emblem",
      savedGameName: `temp_${suffix.toLowerCase()}`,
      savedGameUid: "",
      referredCount: 0,
      referralEarnings: 0,
      passwordSalt: salt,
      passwordHash: hashPassword(crypto.randomBytes(16).toString("hex"), salt)
    };
    db.users.push(guestUser);
    saveDatabase();
    const token = createToken(guestUser.id);
    res.status(201).json({ token, user: sanitizeUser(guestUser) });
  });
  app.get("/api/bootstrap", optionalAuth, (req, res) => {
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
        (n) => !n.targetUserId || n.targetUserId === "ALL" || n.targetUserId === req.user?.id
      ),
      appSettings: getActiveSettings()
    });
  });
  app.get("/api/me", requireAuth, (req, res) => {
    const user = req.user;
    const transactions = db.transactions.filter((t) => t.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const deposits = (db.deposits || []).filter((d) => d.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const withdrawals = (db.withdrawals || []).filter((w) => w.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const matchStats = db.matchStats.filter((s) => s.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const joinedMatches = sanitizeMatchesForUser(
      db.matches.filter((m) => m.joinedUsers.some((j) => j.userId === user.id)),
      user.id
    );
    const tickets = (db.tickets || []).filter((t) => t.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({
      user: sanitizeUser(user),
      transactions,
      deposits,
      withdrawals,
      matchStats,
      joinedMatches,
      tickets
    });
  });
  app.patch("/api/me", requireAuth, (req, res) => {
    const user = req.user;
    const body = req.body ?? {};
    if (typeof body.firstName === "string" && body.firstName.trim()) {
      user.firstName = body.firstName.trim().slice(0, 40);
    }
    if (typeof body.lastName === "string") {
      user.lastName = body.lastName.trim().slice(0, 40);
    }
    if (typeof body.countryCode === "string" && body.countryCode.trim()) {
      user.countryCode = body.countryCode.trim().slice(0, 8);
    }
    if (typeof body.mobile === "string") {
      const cleanDigits = body.mobile.replace(/\D/g, "").slice(0, 15);
      if (cleanDigits && cleanDigits.length < 7) {
        res.status(400).json({ error: "Please enter a valid mobile number (7\u201315 digits)." });
        return;
      }
      user.mobile = cleanDigits;
    }
    if (typeof body.email === "string" && body.email.trim()) {
      const cleanEmail = body.email.trim().toLowerCase().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: "Please enter a valid email address." });
        return;
      }
      user.email = cleanEmail;
    }
    if (typeof body.dateOfBirth === "string") user.dateOfBirth = body.dateOfBirth.slice(0, 20);
    if (body.gender === "Male" || body.gender === "Female") user.gender = body.gender;
    if (typeof body.avatarPreset === "string") user.avatarPreset = body.avatarPreset.slice(0, 30);
    if (typeof body.avatarUrl === "string") {
      if (body.avatarUrl && !isValidImageDataUrl(body.avatarUrl) && !body.avatarUrl.startsWith("https://")) {
        res.status(400).json({ error: "Invalid avatar image format." });
        return;
      }
      user.avatarUrl = body.avatarUrl;
    }
    if (typeof body.darkMode === "boolean") user.darkMode = body.darkMode;
    const validLangs = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa"];
    if (validLangs.includes(body.language)) user.language = body.language;
    if (typeof body.savedGameName === "string") {
      user.savedGameName = body.savedGameName.trim().slice(0, 30);
    }
    if (typeof body.savedGameUid === "string") {
      const cleanUid = body.savedGameUid.trim().slice(0, 14);
      if (cleanUid && !/^\d{6,14}$/.test(cleanUid)) {
        res.status(400).json({ error: "Please enter a valid numeric Game UID (6\u201314 digits)." });
        return;
      }
      user.savedGameUid = cleanUid;
    }
    saveDatabase();
    res.json({ user: sanitizeUser(user) });
  });
  app.post("/api/me/change-password", requireAuth, (req, res) => {
    const user = req.user;
    const { oldPassword, newPassword } = req.body ?? {};
    if (typeof oldPassword !== "string" || typeof newPassword !== "string") {
      res.status(400).json({ error: "Current and new passwords are required." });
      return;
    }
    if (!verifyPassword(oldPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters." });
      return;
    }
    const newSalt = crypto.randomBytes(16).toString("hex");
    user.passwordSalt = newSalt;
    user.passwordHash = hashPassword(newPassword, newSalt);
    saveDatabase();
    res.json({ message: "Password updated successfully." });
  });
  app.post("/api/tournaments/:matchId/join", requireAuth, (req, res) => {
    const user = req.user;
    const match = db.matches.find((m) => m.id === req.params.matchId);
    if (!match) {
      res.status(404).json({ error: "Tournament match not found." });
      return;
    }
    if (match.status !== "UPCOMING") {
      res.status(400).json({ error: "Match is no longer open for joining." });
      return;
    }
    if (match.joinedUsers.some((j) => j.userId === user.id)) {
      res.status(400).json({ error: "You have already joined this match." });
      return;
    }
    if (match.filledSlots >= match.maxSlots) {
      res.status(400).json({ error: "Match slots are full." });
      return;
    }
    const inGameName = typeof req.body?.inGameName === "string" ? req.body.inGameName.trim().slice(0, 30) : "";
    const gameUid = typeof req.body?.uid === "string" ? req.body.uid.trim() : "";
    const requestedPos = req.body?.position !== void 0 ? Number(req.body.position) : void 0;
    if (inGameName.length < 2) {
      res.status(400).json({ error: "Please enter a valid In-Game Name." });
      return;
    }
    if (!/^\d{6,14}$/.test(gameUid)) {
      res.status(400).json({ error: "Please enter a valid numeric Free Fire UID (6\u201314 digits)." });
      return;
    }
    const taken = new Set(match.takenPositions || []);
    let chosenPos = requestedPos;
    if (chosenPos !== void 0) {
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
    if (chosenPos === void 0) {
      res.status(400).json({ error: "No slots available." });
      return;
    }
    const totalBal = computeTotalBalance(user);
    if (totalBal < match.entryFee) {
      res.status(400).json({ error: "Insufficient wallet balance. Add coins in My Wallet." });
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
      joinedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (match.entryFee > 0) {
      db.transactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        userId: user.id,
        type: "ENTRY_FEE",
        amount: match.entryFee,
        title: `Joined ${match.title}`,
        upiOrRef: `MATCH-${match.id}`,
        status: "SUCCESS",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    db.matchStats.unshift({
      id: `stat-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      matchId: match.id,
      matchInfo: `${match.teamType.toUpperCase()} - ${match.title}`,
      dateTime: (/* @__PURE__ */ new Date()).toLocaleString("en-IN"),
      paid: match.entryFee,
      won: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    syncLeaderboardWithUsers();
    saveDatabase();
    broadcastLiveEvent({ type: "leaderboard:updated", leaderboard: db.leaderboard });
    const [sanitizedMatch] = sanitizeMatchesForUser([match], user.id);
    res.json({
      user: sanitizeUser(user),
      match: sanitizedMatch,
      transactions: db.transactions.filter((t) => t.userId === user.id),
      matchStats: db.matchStats.filter((s) => s.userId === user.id),
      leaderboard: db.leaderboard
    });
  });
  app.post("/api/contests/private", requireAuth, (req, res) => {
    const user = req.user;
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 50) : "";
    const teamType = req.body?.teamType;
    const entryFee = Number(req.body?.entryFee || 0);
    const map = typeof req.body?.map === "string" ? req.body.map.trim().slice(0, 30) : "Iron Cage";
    if (title.length < 3 || !["1v1", "2v2", "4v4"].includes(teamType)) {
      res.status(400).json({ error: "Valid room title and team format are required." });
      return;
    }
    if (!Number.isFinite(entryFee) || entryFee < 0 || entryFee > 1e3) {
      res.status(400).json({ error: "Entry fee must be between \u20B90 and \u20B91000." });
      return;
    }
    const maxSlots = teamType === "1v1" ? 2 : teamType === "2v2" ? 4 : 8;
    const inviteCode = `ZX-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const match = {
      id: `match-pvt-${crypto.randomUUID().slice(0, 8)}`,
      categoryId: "cat-pvt-contest",
      title,
      mode: `Private Contest \xB7 ${teamType}`,
      map: map || "Iron Cage",
      teamType,
      entryFee,
      prizePool: Math.round(entryFee * maxSlots * 0.9),
      perKill: 0,
      maxSlots,
      filledSlots: 0,
      takenPositions: [],
      startTime: "Open Now",
      status: "UPCOMING",
      roomId: String(Math.floor(1e7 + Math.random() * 89999999)),
      roomPassword: inviteCode.slice(3, 7),
      isPrivate: true,
      inviteCode,
      hostUsername: user.username,
      joinedUsers: []
    };
    db.matches.unshift(match);
    saveDatabase();
    const [sanitized] = sanitizeMatchesForUser([match], user.id);
    res.status(201).json({ match: sanitized });
  });
  app.get("/api/contests/private", requireAuth, (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code.trim().toUpperCase() : "";
    const match = db.matches.find((m) => m.isPrivate && m.inviteCode?.toUpperCase() === code);
    if (!match) {
      res.status(404).json({ error: "No Private Contest found with that Invite Code." });
      return;
    }
    const [sanitized] = sanitizeMatchesForUser([match], req.user.id);
    res.json({ match: sanitized });
  });
  app.post("/api/wallet/deposit", requireAuth, (req, res) => {
    const user = req.user;
    const settings = getActiveSettings();
    const minCoins = Math.max(1, settings.minAddCoins ?? 10);
    const maxCoins = Math.max(minCoins, settings.maxAddCoins ?? 1e4);
    const coinsPerRupee = Math.max(0.1, settings.coinsPerRupee ?? 1);
    const amount = Number(req.body?.amount);
    const method = typeof req.body?.method === "string" ? req.body.method.trim().slice(0, 30) : "UPI";
    const utr = typeof req.body?.utr === "string" ? req.body.utr.trim().slice(0, 36) : "";
    const screenshotUrl = typeof req.body?.screenshotUrl === "string" ? req.body.screenshotUrl.trim() : void 0;
    if (!Number.isFinite(amount) || amount < minCoins || amount > maxCoins) {
      res.status(400).json({ error: `Deposit amount must be between \u20B9${minCoins} and \u20B9${maxCoins}.` });
      return;
    }
    if (utr.length < 6) {
      res.status(400).json({ error: "Please enter a valid 6\u201336 character UPI UTR / Transaction ID." });
      return;
    }
    if (screenshotUrl && !isValidImageDataUrl(screenshotUrl)) {
      res.status(400).json({ error: "Payment screenshot must be an image under 280 KB." });
      return;
    }
    const coins = Number((amount * coinsPerRupee).toFixed(2));
    const dep = {
      id: `dep-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      amount: Number(amount.toFixed(2)),
      coins,
      method,
      utr,
      screenshotUrl,
      status: "Pending",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const tx = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: "DEPOSIT",
      amount: coins,
      title: `Add Coins via ${method} (\u20B9${dep.amount})`,
      upiOrRef: `UTR-${utr}`,
      method,
      screenshotUrl,
      status: "PENDING",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.deposits = db.deposits || [];
    db.deposits.unshift(dep);
    db.transactions.unshift(tx);
    saveDatabase();
    res.status(201).json({
      user: sanitizeUser(user),
      deposits: db.deposits.filter((d) => d.userId === user.id),
      transactions: db.transactions.filter((t) => t.userId === user.id)
    });
  });
  app.post("/api/wallet/withdraw", requireAuth, (req, res) => {
    const user = req.user;
    const settings = getActiveSettings();
    const minW = Math.max(1, settings.minWithdrawal || 20);
    const maxW = Math.max(minW, settings.maxWithdrawal || 5e4);
    const amount = Number(req.body?.amount);
    const method = req.body?.method === "BANK" ? "BANK" : "UPI";
    const upiId = typeof req.body?.upiId === "string" ? req.body.upiId.trim().slice(0, 100) : "";
    const bankAccountName = typeof req.body?.bankAccountName === "string" ? req.body.bankAccountName.trim().slice(0, 60) : "";
    const bankAccountNumber = typeof req.body?.bankAccountNumber === "string" ? req.body.bankAccountNumber.replace(/\D/g, "").slice(0, 24) : "";
    const bankIfsc = typeof req.body?.bankIfsc === "string" ? req.body.bankIfsc.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 14) : "";
    if (!Number.isFinite(amount) || amount < minW || amount > maxW) {
      res.status(400).json({ error: `Withdrawal amount must be between \u20B9${minW} and \u20B9${maxW}.` });
      return;
    }
    if (method === "UPI" && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(upiId)) {
      res.status(400).json({ error: "Please enter a valid UPI ID (e.g. player@upi)." });
      return;
    }
    if (method === "BANK" && (bankAccountName.length < 2 || !/^\d{6,20}$/.test(bankAccountNumber) || !/^[A-Z0-9]{6,14}$/.test(bankIfsc))) {
      res.status(400).json({ error: "Please enter valid Bank Account details and IFSC code." });
      return;
    }
    if ((user.winningBalance || 0) < amount) {
      res.status(400).json({
        error: `Only winnings can be redeemed. Available winning balance: \u20B9${(user.winningBalance || 0).toFixed(1)}`
      });
      return;
    }
    const rounded = Number(amount.toFixed(2));
    user.winningBalance = Number(((user.winningBalance || 0) - rounded).toFixed(2));
    user.balance = computeTotalBalance(user);
    user.coins = user.balance;
    user.payoutsCount = (user.payoutsCount || 0) + 1;
    user.totalWithdrawals = Number(((user.totalWithdrawals || 0) + rounded).toFixed(2));
    const maskedAcc = bankAccountNumber.length > 4 ? `XXXX${bankAccountNumber.slice(-4)}` : bankAccountNumber;
    const wdr = {
      id: `wdr-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      amount: rounded,
      method,
      ...method === "UPI" ? { upiId } : { bankAccountName, bankAccountNumber, bankIfsc },
      status: "Pending",
      refunded: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const tx = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      type: "WITHDRAW",
      amount: rounded,
      title: method === "UPI" ? `Withdraw to UPI (${upiId})` : `Bank Transfer (${maskedAcc})`,
      upiOrRef: method === "UPI" ? upiId : `${maskedAcc} \xB7 ${bankIfsc}`,
      payoutMethod: method,
      ...method === "BANK" ? { bankDetails: `${bankAccountName} \xB7 ${maskedAcc} (${bankIfsc})` } : {},
      status: "PENDING",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.withdrawals = db.withdrawals || [];
    db.withdrawals.unshift(wdr);
    db.transactions.unshift(tx);
    db.recentWithdrawals.unshift({
      id: `wd-${crypto.randomUUID().slice(0, 6)}`,
      username: user.username,
      amount: rounded,
      verified: true,
      timeAgo: "Just now"
    });
    db.recentWithdrawals = db.recentWithdrawals.slice(0, 15);
    saveDatabase();
    broadcastLiveEvent({ type: "withdrawal:created", recentWithdrawals: db.recentWithdrawals });
    res.status(201).json({
      user: sanitizeUser(user),
      withdrawals: db.withdrawals.filter((w) => w.userId === user.id),
      transactions: db.transactions.filter((t) => t.userId === user.id),
      recentWithdrawals: db.recentWithdrawals
    });
  });
  app.post("/api/promo-submit", requireAuth, (req, res) => {
    const user = req.user;
    const { videoUrl, channelName } = req.body ?? {};
    if (typeof videoUrl !== "string" || !/^https:\/\/.*/i.test(videoUrl.trim())) {
      res.status(400).json({ error: "Please enter a valid https:// video link" });
      return;
    }
    if (typeof channelName !== "string" || channelName.trim().length < 2) {
      res.status(400).json({ error: "Please enter your channel name" });
      return;
    }
    const submission = {
      id: `promo-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      videoUrl: videoUrl.trim().slice(0, 200),
      channelName: channelName.trim().slice(0, 60),
      status: "UNDER_REVIEW",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.promoSubmissions.unshift(submission);
    saveDatabase();
    res.status(201).json({ submission });
  });
  app.post("/api/feedback", requireAuth, (req, res) => {
    const user = req.user;
    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 4) {
      res.status(400).json({ error: "Please select a star rating (1\u20135) and enter feedback" });
      return;
    }
    const entry = {
      id: `fb-${crypto.randomUUID().slice(0, 6)}`,
      username: user.username,
      rating,
      comment: comment.slice(0, 160),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      avatarUrl: user.avatarUrl
    };
    db.feedbacks.unshift(entry);
    db.feedbacks = db.feedbacks.slice(0, 20);
    saveDatabase();
    broadcastLiveEvent({ type: "feedback:created", entry, feedbacks: db.feedbacks });
    res.status(201).json({ feedbacks: db.feedbacks });
  });
  app.post("/api/support/tickets", requireAuth, (req, res) => {
    const user = req.user;
    const subject = typeof req.body?.subject === "string" ? req.body.subject.trim().slice(0, 120) : "";
    const message = typeof req.body?.message === "string" ? req.body.message.trim().slice(0, 1500) : "";
    if (subject.length < 3 || message.length < 5) {
      res.status(400).json({ error: "Please enter a valid subject and message." });
      return;
    }
    const ticket = {
      id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      subject,
      message,
      status: "Open",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.tickets = db.tickets || [];
    db.tickets.unshift(ticket);
    saveDatabase();
    res.status(201).json({
      ticket,
      tickets: db.tickets.filter((t) => t.userId === user.id)
    });
  });
  const isProd = process.env.NODE_ENV === "production";
  const portArgIdx = process.argv.indexOf("--port");
  const cliPort = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? Number(process.argv[portArgIdx + 1]) : Number(process.argv.find((a) => a.startsWith("--port="))?.split("=")[1]);
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const port = (Number.isFinite(cliPort) && cliPort > 0 ? cliPort : 0) || (!isProd ? envPort && envPort !== nginxPort ? envPort : 3e3 : envPort || 3e3);
  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: "/ws/live" });
  wss.on("error", (err) => {
    console.error("Live WebSocket server error:", err);
  });
  broadcastLiveEvent = (payload) => {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };
  wss.on("connection", (socket) => {
    syncLeaderboardWithUsers();
    socket.send(
      JSON.stringify({
        type: "feed:init",
        feedbacks: db.feedbacks,
        recentWithdrawals: db.recentWithdrawals,
        leaderboard: db.leaderboard
      })
    );
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  httpServer.listen(port, "0.0.0.0", () => {
    console.log(`ZoneX Arena server running on http://0.0.0.0:${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
