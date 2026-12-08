import type {
  AdminDashboardStats,
  AnnouncementItem,
  AppControlSettings,
  AppNotification,
  AuditLogEntry,
  BannerItem,
  DepositRequest,
  FeedbackEntry,
  LeaderboardConfig,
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
  WalletTransaction,
  WithdrawalRequest,
} from '../types';

let inMemoryAdminToken: string | null = null;

export function setAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getAdminToken(): string | null {
  return inMemoryAdminToken;
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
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
        : `Admin request failed (${res.status})`;
    if (res.status === 401) {
      inMemoryAdminToken = null;
    }
    throw new Error(errMsg);
  }
  return parsed as T;
}

export async function getAdminStatus(): Promise<{ isConfigured: boolean; hasEnvPasscode: boolean }> {
  return adminRequest('/api/admin/status');
}

export async function claimInitialAdmin(payload: {
  name: string;
  username?: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await adminRequest<{ token: string; user: UserProfile }>('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAdminToken(res.token);
  return res;
}

export async function loginAdmin(payload: {
  identifier: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const res = await adminRequest<{ token: string; user: UserProfile }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAdminToken(res.token);
  return res;
}

export async function fetchAdminMe(): Promise<{ user: UserProfile }> {
  return adminRequest('/api/admin/me');
}

export async function fetchAdminDashboard(): Promise<{
  stats: AdminDashboardStats;
  recentMatches: TournamentMatch[];
  pendingWithdrawals: WithdrawalRequest[];
  pendingDeposits: DepositRequest[];
}> {
  return adminRequest('/api/admin/dashboard');
}

export async function fetchAdminPlayers(q = '', status = 'ALL'): Promise<{ players: UserProfile[] }> {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (status && status !== 'ALL') params.set('status', status);
  const qs = params.toString();
  return adminRequest(`/api/admin/players${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminPlayerDetail(id: string): Promise<{
  player: UserProfile;
  transactions: WalletTransaction[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  matchStats: MatchStatEntry[];
  tickets: SupportTicket[];
  referrals: ReferralRecord[];
}> {
  return adminRequest(`/api/admin/players/${encodeURIComponent(id)}`);
}

export async function updateAdminPlayer(
  id: string,
  patch: Partial<{
    status: 'Active' | 'Banned';
    walletRestricted: boolean;
    profileEditRestricted: boolean;
    referralSuspended: boolean;
    restrictionReason: string;
    role: 'player' | 'admin' | 'super_admin';
    matchesPlayed: number;
    totalKilled: number;
    amountWon: number;
    rankTitle: string;
    level: number;
  }>,
): Promise<{ player: UserProfile }> {
  return adminRequest(`/api/admin/players/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function adjustAdminPlayerWallet(
  id: string,
  payload: {
    type: 'credit' | 'debit';
    wallet: 'depositedBalance' | 'winningBalance' | 'bonusBalance';
    amount: number;
    reason: string;
  },
): Promise<{ player: UserProfile }> {
  return adminRequest(`/api/admin/players/${encodeURIComponent(id)}/wallet`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminMatches(): Promise<{
  matches: TournamentMatch[];
  categories: TournamentCategory[];
}> {
  return adminRequest('/api/admin/matches');
}

export async function createAdminMatch(
  payload: Partial<TournamentMatch>,
): Promise<{ match: TournamentMatch }> {
  return adminRequest('/api/admin/matches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminMatch(
  id: string,
  payload: Partial<TournamentMatch>,
): Promise<{ match: TournamentMatch }> {
  return adminRequest(`/api/admin/matches/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function cancelAdminMatch(
  id: string,
  reason: string,
): Promise<{ match: TournamentMatch; refundedPlayers: number }> {
  return adminRequest(`/api/admin/matches/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function deleteAdminMatch(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/matches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function submitAdminMatchResults(
  id: string,
  results: MatchResultRow[],
  publish = true,
): Promise<{ match: TournamentMatch }> {
  return adminRequest(`/api/admin/matches/${encodeURIComponent(id)}/results`, {
    method: 'POST',
    body: JSON.stringify({ results, publish }),
  });
}

export async function fetchAdminDeposits(): Promise<{ deposits: DepositRequest[] }> {
  return adminRequest('/api/admin/deposits');
}

export async function reviewAdminDeposit(
  id: string,
  action: 'approve' | 'reject',
  adminNote?: string,
): Promise<{ deposit: DepositRequest }> {
  return adminRequest(`/api/admin/deposits/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ action, adminNote }),
  });
}

export async function fetchAdminWithdrawals(): Promise<{ withdrawals: WithdrawalRequest[] }> {
  return adminRequest('/api/admin/withdrawals');
}

export async function reviewAdminWithdrawal(
  id: string,
  action: 'approve' | 'reject',
  adminNote?: string,
): Promise<{ withdrawal: WithdrawalRequest }> {
  return adminRequest(`/api/admin/withdrawals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ action, adminNote }),
  });
}

export async function fetchAdminSettings(): Promise<{ settings: AppControlSettings }> {
  return adminRequest('/api/admin/settings');
}

export async function saveAdminSettings(
  patch: Partial<AppControlSettings>,
): Promise<{ settings: AppControlSettings }> {
  return adminRequest('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function fetchAdminCategories(): Promise<{ categories: TournamentCategory[] }> {
  return adminRequest('/api/admin/categories');
}

export async function createAdminCategory(
  payload: Partial<TournamentCategory>,
): Promise<{ category: TournamentCategory; categories: TournamentCategory[] }> {
  return adminRequest('/api/admin/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCategory(
  id: string,
  payload: Partial<TournamentCategory>,
): Promise<{ category: TournamentCategory; categories: TournamentCategory[] }> {
  return adminRequest(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCategory(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminBanners(): Promise<{ banners: BannerItem[] }> {
  return adminRequest('/api/admin/banners');
}

export async function createAdminBanner(
  payload: Partial<BannerItem>,
): Promise<{ banner: BannerItem; banners: BannerItem[] }> {
  return adminRequest('/api/admin/banners', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminBanner(
  id: string,
  payload: Partial<BannerItem>,
): Promise<{ banner: BannerItem }> {
  return adminRequest(`/api/admin/banners/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminBanner(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/banners/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminAnnouncements(): Promise<{ announcements: AnnouncementItem[] }> {
  return adminRequest('/api/admin/announcements');
}

export async function createAdminAnnouncement(
  payload: Partial<AnnouncementItem>,
): Promise<{ announcement: AnnouncementItem }> {
  return adminRequest('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminAnnouncement(
  id: string,
  payload: Partial<AnnouncementItem>,
): Promise<{ announcement: AnnouncementItem }> {
  return adminRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminAnnouncement(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminNotifications(): Promise<{ notifications: AppNotification[] }> {
  return adminRequest('/api/admin/notifications');
}

export async function createAdminNotification(
  payload: Partial<AppNotification>,
): Promise<{ notification: AppNotification }> {
  return adminRequest('/api/admin/notifications', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminNotification(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/notifications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminTickets(): Promise<{ tickets: SupportTicket[] }> {
  return adminRequest('/api/admin/tickets');
}

export async function updateAdminTicket(
  id: string,
  payload: { status?: 'Open' | 'Resolved'; adminReply?: string },
): Promise<{ ticket: SupportTicket }> {
  return adminRequest(`/api/admin/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminFeedbacks(): Promise<{ feedbacks: FeedbackEntry[] }> {
  return adminRequest('/api/admin/feedbacks');
}

export async function deleteAdminFeedback(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/feedbacks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminPromos(): Promise<{ promos: PromoSubmission[] }> {
  return adminRequest('/api/admin/promos');
}

export async function reviewAdminPromo(
  id: string,
  payload: { action: 'approve' | 'reject'; rewardAmount?: number; adminNote?: string },
): Promise<{ promo: PromoSubmission }> {
  return adminRequest(`/api/admin/promos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminPromoCodes(): Promise<{ promoCodes: PromoCodeItem[] }> {
  return adminRequest('/api/admin/promo-codes');
}

export async function createAdminPromoCode(
  payload: Partial<PromoCodeItem>,
): Promise<{ promoCode: PromoCodeItem }> {
  return adminRequest('/api/admin/promo-codes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminPromoCode(
  id: string,
  payload: Partial<PromoCodeItem>,
): Promise<{ promoCode: PromoCodeItem }> {
  return adminRequest(`/api/admin/promo-codes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminPromoCode(id: string): Promise<{ ok: boolean }> {
  return adminRequest(`/api/admin/promo-codes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminReferrals(): Promise<{
  referrals: ReferralRecord[];
  summary: { total: number; credited: number; pending: number; flagged: number; revoked: number };
}> {
  return adminRequest('/api/admin/referrals');
}

export async function updateAdminReferral(
  id: string,
  payload: { action: 'credit' | 'flag' | 'revoke'; flagReason?: string },
): Promise<{ referral: ReferralRecord }> {
  return adminRequest(`/api/admin/referrals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminLeaderboard(): Promise<{
  leaderboard: LeaderboardEntry[];
  config?: LeaderboardConfig;
}> {
  return adminRequest('/api/admin/leaderboard');
}

export async function updateAdminLeaderboard(payload: {
  action: 'upsert' | 'delete' | 'sync';
  entry?: Partial<LeaderboardEntry>;
  username?: string;
}): Promise<{ leaderboard: LeaderboardEntry[] }> {
  return adminRequest('/api/admin/leaderboard', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminAuditLogs(): Promise<{ auditLogs: AuditLogEntry[] }> {
  return adminRequest('/api/admin/audit-logs');
}
