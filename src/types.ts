export type AppLanguage = 'en' | 'hi' | 'bn' | 'mr' | 'ta' | 'te' | 'gu' | 'pa';

export type UserRole = 'player' | 'admin' | 'super_admin';

export interface UserProfile {
  id: string;
  uid?: string;
  playerUid?: string;
  role?: UserRole;
  status?: 'Active' | 'Banned';
  walletRestricted?: boolean;
  profileEditRestricted?: boolean;
  referralSuspended?: boolean;
  restrictionReason?: string;
  firstName: string;
  lastName: string;
  username: string;
  countryCode: string;
  mobile: string;
  phone?: string;
  email: string;
  emailVerified?: boolean;
  referralCode: string;
  myReferralCode: string;
  rankTitle: string;
  level: number;
  balance: number;
  depositedBalance: number;
  winningBalance: number;
  bonusBalance?: number;
  coins?: number;
  payoutsCount: number;
  totalWithdrawals?: number;
  matchesPlayed: number;
  totalKilled: number;
  amountWon: number;
  winRate: number;
  darkMode: boolean;
  language: AppLanguage;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female';
  avatarPreset?: string;
  avatarUrl?: string;
  savedGameName?: string;
  savedGameUid?: string;
  referredCount: number;
  referralEarnings: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TournamentCategory {
  id: string;
  slug: string;
  title: string;
  shortTag: string;
  accentGradient: string;
  artVariant: 'battle' | 'headshot' | 'yellow' | 'promo';
  badgeLabel: string;
  bannerUrl?: string;
  isPrivateContest?: boolean;
  order?: number;
}

export type MatchStatus = 'UPCOMING' | 'ONGOING' | 'RESULTS' | 'CANCELLED';

export interface MatchResultRow {
  rank: number;
  playerName: string;
  userId?: string;
  kills: number;
  winning: number;
  prizeStatus?: 'Pending' | 'Credited';
}

export interface JoinedRosterEntry {
  inGameName: string;
  position: number;
  joinedAt: string;
}

export interface TournamentMatch {
  id: string;
  categoryId: string;
  title: string;
  game?: string;
  mode: string;
  map: string;
  teamType: 'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4';
  bannerUrl?: string;
  entryFee: number;
  prizePool: number;
  perKill: number;
  rank1Prize?: number;
  rank2Prize?: number;
  rank3Prize?: number;
  maxSlots: number;
  filledSlots: number;
  takenPositions?: number[];
  startTime: string;
  dateLabel?: string;
  timeLabel?: string;
  startsAt?: string;
  revealAt?: string;
  roomRevealed?: boolean;
  status: MatchStatus;
  roomId: string;
  roomPassword: string;
  isPrivate?: boolean;
  inviteCode?: string;
  hostUid?: string;
  hostUsername?: string;
  winnerUsername?: string;
  winnerPrizeStatus?: 'Pending' | 'Credited';
  resultsStatus?: 'NONE' | 'DRAFT' | 'PUBLISHED';
  results?: MatchResultRow[];
  joinedRoster?: JoinedRosterEntry[];
  cancelReason?: string;
  cancelledAt?: string;
  refundedCount?: number;
  joinedUsers: {
    userId: string;
    username: string;
    inGameName: string;
    uid: string;
    position?: number;
    joinedAt: string;
  }[];
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'DEPOSIT' | 'WITHDRAW' | 'ENTRY_FEE' | 'WINNING' | 'BONUS';
  amount: number;
  title: string;
  upiOrRef: string;
  method?: string;
  payoutMethod?: 'UPI' | 'BANK';
  bankDetails?: string;
  screenshotUrl?: string;
  adminNote?: string;
  refunded?: boolean;
  idempotencyKey?: string;
  status: 'SUCCESS' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface DepositRequest {
  id: string;
  userId: string;
  playerUid?: string;
  username: string;
  amount: number;
  coins: number;
  method: string;
  utr: string;
  screenshotUrl?: string;
  idempotencyKey?: string;
  testMode?: boolean;
  webhookVerified?: boolean;
  status: 'Pending' | 'Approved' | 'Rejected';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  playerUid?: string;
  username: string;
  amount: number;
  method: 'UPI' | 'BANK';
  upiId?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  idempotencyKey?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  refunded?: boolean;
  adminNote?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface LeaderboardEntry {
  uid?: string;
  rank: number;
  username: string;
  playerUid?: string;
  gameId?: string;
  matches: number;
  kills: number;
  winnings: number;
  tier: string;
  avatarUrl?: string;
}

export interface MatchStatEntry {
  id: string;
  userId: string;
  matchId?: string;
  matchInfo: string;
  dateTime: string;
  paid: number;
  won: number;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId?: string;
  username: string;
  rating: number;
  comment: string;
  createdAt: string;
  avatarUrl?: string;
}

export interface WithdrawalTicker {
  id: string;
  username: string;
  amount: number;
  verified: boolean;
  timeAgo: string;
  createdAt?: string;
  avatarUrl?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category?: string;
  date: string;
  pinned?: boolean;
}

export interface PromoSubmission {
  id: string;
  userId: string;
  username?: string;
  videoUrl: string;
  channelName: string;
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  rewardAmount?: number;
  adminNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface PromoCodeItem {
  id: string;
  code: string;
  rewardAmount: number;
  rewardWallet: 'bonusBalance' | 'depositedBalance' | 'winningBalance';
  maxUses: number;
  usedCount: number;
  usedByUserIds: string[];
  active: boolean;
  description?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referrerUsername: string;
  referredUserId: string;
  referredUsername: string;
  codeUsed: string;
  ownerBonus: number;
  friendBonus: number;
  trigger: 'SIGNUP' | 'FIRST_JOIN' | 'FIRST_DEPOSIT';
  status: 'Pending' | 'Credited' | 'Flagged' | 'Revoked';
  flagReason?: string;
  createdAt: string;
  creditedAt?: string;
}

export interface BannerItem {
  id: string;
  imageUrl: string;
  badgeText?: string;
  title?: string;
  subtitle?: string;
  targetMatchId?: string;
  active: boolean;
}

export interface SupportTicket {
  id: string;
  userId: string;
  username: string;
  subject: string;
  message: string;
  status: 'Open' | 'Resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  targetUserId?: string;
  createdAt: string;
}

export interface AboutContentConfig {
  headline: string;
  body: string;
}

export interface TermsContentConfig {
  lastUpdated: string;
  sections: string[];
}

export interface LeaderboardConfig {
  enabled: boolean;
  sortBy: 'winnings' | 'kills' | 'matches';
  seasonLabel: string;
}

export interface AppControlSettings {
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  registrationsEnabled: boolean;
  guestLoginEnabled?: boolean;
  minWithdrawal: number;
  maxWithdrawal?: number;
  minAddCoins?: number;
  maxAddCoins?: number;
  coinsPerRupee?: number;
  coinPackages?: number[];
  merchantUpiId: string;
  upiLabel: string;
  customQrUrl?: string;
  upiInstructions?: string;
  supportEmail: string;
  supportTelegram: string;
  supportAddress?: string;
  supportHours?: string;
  referralEnabled?: boolean;
  referralFriendBonus?: number;
  referralOwnerBonus?: number;
  referralRewardTrigger?: 'SIGNUP' | 'FIRST_JOIN' | 'FIRST_DEPOSIT';
  maxReferralsPerUser?: number;
  referralHeadline?: string;
  referralSubheadline?: string;
  promoChallengeEnabled?: boolean;
  promoChallengeReward?: number;
  aboutContent?: AboutContentConfig;
  termsContent?: TermsContentConfig;
  leaderboardConfig?: LeaderboardConfig;
  testMode?: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorRole: UserRole | 'system';
  action: string;
  targetCollection?: string;
  targetId?: string;
  summary: string;
  severity: 'info' | 'warn' | 'critical';
  createdAt: string;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  role: 'admin' | 'super_admin';
  active: boolean;
  grantedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDashboardStats {
  totalPlayers: number;
  totalMatches: number;
  activeMatches: number;
  totalWalletBalance: number;
  totalDeposits: number;
  pendingWithdrawals: number;
  pendingDeposits?: number;
  openTickets?: number;
  pendingPromos?: number;
  totalMatchesCancelled?: number;
}
