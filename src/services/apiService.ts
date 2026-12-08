import type {
  AnnouncementItem,
  AppControlSettings,
  AppLanguage,
  AppNotification,
  BannerItem,
  DepositRequest,
  FeedbackEntry,
  LeaderboardEntry,
  MatchStatEntry,
  PromoSubmission,
  ReferralRecord,
  SupportTicket,
  TournamentCategory,
  TournamentMatch,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest,
  WithdrawalTicker,
} from '../types';

export const DEFAULT_APP_SETTINGS: AppControlSettings = {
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
    body: "ZoneX Arena is a dynamic leader in the eSports arena, specializing in top-tier tournaments for popular games like Free Fire and BGMI. We are committed to creating an unparalleled competitive environment where gamers of all levels can challenge themselves and connect with others. Our platform ensures smooth tournament execution with real-time updates, fair play, and robust support.",
  },
  termsContent: {
    lastUpdated: '2026-12-08',
    sections: [
      'Acceptance of Terms: By using ZoneX Arena, you agree to comply with and be bound by these Terms and Conditions.',
      'Eligibility: Users must be at least 13 years old to participate in tournaments.',
    ],
  },
  leaderboardConfig: {
    enabled: true,
    sortBy: 'winnings',
    seasonLabel: 'Season 1',
  },
};

const TOKEN_STORAGE_KEY = 'zonex_auth_token';

function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }
  if (!res.ok) {
    const errMsg =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Request failed (${res.status})`;
    if (res.status === 401) {
      setStoredToken(null);
    }
    throw new Error(errMsg);
  }
  return parsed as T;
}

export interface BootstrapResponse {
  categories: TournamentCategory[];
  matches: TournamentMatch[];
  leaderboard: LeaderboardEntry[];
  feedbacks: FeedbackEntry[];
  recentWithdrawals: WithdrawalTicker[];
  announcements: AnnouncementItem[];
  banners: BannerItem[];
  notifications: AppNotification[];
  appSettings: AppControlSettings;
}

export interface MeResponse {
  user: UserProfile;
  transactions: WalletTransaction[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  matchStats: MatchStatEntry[];
  joinedMatches: TournamentMatch[];
  tickets: SupportTicket[];
  referrals?: ReferralRecord[];
  promoSubmissions?: PromoSubmission[];
}

export function hasAuthToken(): boolean {
  return Boolean(getStoredToken());
}

export async function fetchBootstrap(): Promise<BootstrapResponse> {
  return apiRequest<BootstrapResponse>('/api/bootstrap');
}

export async function loginAccount(payload: {
  identifier: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setStoredToken(res.token);
  return res;
}

export async function registerAccount(payload: {
  firstName: string;
  lastName: string;
  username: string;
  inGameName: string;
  countryCode: string;
  mobile: string;
  email: string;
  referralCode?: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setStoredToken(res.token);
  return res;
}

export async function createTemporaryAccount(): Promise<{ token: string; user: UserProfile }> {
  const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/guest', {
    method: 'POST',
  });
  setStoredToken(res.token);
  return res;
}

export async function logoutAccount(): Promise<void> {
  try {
    if (getStoredToken()) {
      await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    }
  } finally {
    setStoredToken(null);
  }
}

export async function fetchMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/me');
}

export async function updateMe(patch: {
  firstName?: string;
  lastName?: string;
  countryCode?: string;
  mobile?: string;
  email?: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female';
  avatarPreset?: string;
  avatarUrl?: string;
  darkMode?: boolean;
  language?: AppLanguage;
  savedGameName?: string;
  savedGameUid?: string;
}): Promise<{ user: UserProfile }> {
  return apiRequest<{ user: UserProfile }>('/api/me', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  await apiRequest<{ message: string }>('/api/me/change-password', {
    method: 'POST',
    body: JSON.stringify({ oldPassword, newPassword }),
  });
}

export async function joinTournamentMatch(params: {
  matchId: string;
  inGameName: string;
  uid: string;
  position?: number;
}): Promise<{
  user: UserProfile;
  match: TournamentMatch;
  transactions: WalletTransaction[];
  matchStats: MatchStatEntry[];
  leaderboard: LeaderboardEntry[];
}> {
  return apiRequest(`/api/tournaments/${encodeURIComponent(params.matchId)}/join`, {
    method: 'POST',
    body: JSON.stringify({
      inGameName: params.inGameName,
      uid: params.uid,
      position: params.position,
    }),
  });
}

export async function createPrivateContest(payload: {
  title: string;
  teamType: '1v1' | '2v2' | '4v4';
  entryFee: number;
  map: string;
}): Promise<{ match: TournamentMatch }> {
  return apiRequest('/api/contests/private', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function findPrivateContestByCode(
  inviteCode: string,
): Promise<{ match: TournamentMatch }> {
  return apiRequest(`/api/contests/private?code=${encodeURIComponent(inviteCode.trim())}`);
}

export async function submitDeposit(payload: {
  amount: number;
  method: string;
  utr?: string;
  screenshotUrl?: string;
}): Promise<{
  user: UserProfile;
  deposits: DepositRequest[];
  transactions: WalletTransaction[];
}> {
  return apiRequest('/api/wallet/deposit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitWithdrawal(payload: {
  amount: number;
  method?: 'UPI' | 'BANK';
  upiId?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
}): Promise<{
  user: UserProfile;
  withdrawals: WithdrawalRequest[];
  transactions: WalletTransaction[];
  recentWithdrawals: WithdrawalTicker[];
}> {
  return apiRequest('/api/wallet/withdraw', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitPromo(videoUrl: string, channelName: string): Promise<void> {
  await apiRequest('/api/promo-submit', {
    method: 'POST',
    body: JSON.stringify({ videoUrl, channelName }),
  });
}

export async function submitFeedback(
  rating: number,
  comment: string,
): Promise<{ feedbacks: FeedbackEntry[] }> {
  return apiRequest('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({ rating, comment }),
  });
}

export async function submitSupportTicket(
  subject: string,
  message: string,
): Promise<{ ticket: SupportTicket; tickets: SupportTicket[] }> {
  return apiRequest('/api/support/tickets', {
    method: 'POST',
    body: JSON.stringify({ subject, message }),
  });
}

export async function redeemPromoCode(code: string): Promise<{
  message: string;
  user: UserProfile;
  transactions: WalletTransaction[];
}> {
  return apiRequest('/api/promo-codes/redeem', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

