import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldAlert, User, Wrench } from 'lucide-react';
import { AboutView } from './components/AboutView';
import { AccountView } from './components/AccountView';
import { ActionModals } from './components/ActionModals';
import { AdminShell } from './components/Admin/AdminShell';
import { AnnouncementView } from './components/AnnouncementView';
import { AuthScreens } from './components/AuthScreens';
import { GoldCoinIcon, SkillClashEmblem } from './components/BrandIcons';
import { ChooseLanguageView } from './components/ChooseLanguageView';
import { CustomerSupportView } from './components/CustomerSupportView';
import { HomePlayView, type ModalType } from './components/HomePlayView';
import { MoreView } from './components/MoreView';
import { MyMatchesView } from './components/MyMatchesView';
import { MyProfileView } from './components/MyProfileView';
import { MyStatisticsView } from './components/MyStatisticsView';
import { MyWalletView, type WithdrawPayload } from './components/MyWalletView';
import { NotificationsView } from './components/NotificationsView';
import { ReferAndEarnView } from './components/ReferAndEarnView';
import { TermsView } from './components/TermsView';
import { TopPlayersView } from './components/TopPlayersView';
import { TournamentsView } from './components/TournamentsView';
import {
  changePassword,
  createPrivateContest,
  DEFAULT_APP_SETTINGS,
  fetchBootstrap,
  fetchMe,
  findPrivateContestByCode,
  hasAuthToken,
  joinTournamentMatch,
  logoutAccount,
  redeemPromoCode,
  submitDeposit,
  submitFeedback,
  submitPromo,
  submitSupportTicket,
  submitWithdrawal,
  updateMe,
} from './services/apiService';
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
  ReferralRecord,
  SupportTicket,
  TournamentCategory,
  TournamentMatch,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest,
  WithdrawalTicker,
} from './types';

type ActiveRoute =
  | 'more'
  | 'play'
  | 'account'
  | 'tournaments'
  | 'contests'
  | 'my_matches'
  | 'wallet'
  | 'profile'
  | 'statistics'
  | 'leaders'
  | 'support'
  | 'language'
  | 'refer'
  | 'about'
  | 'terms'
  | 'announcements'
  | 'notifications';

const SUB_ROUTES: ActiveRoute[] = [
  'wallet',
  'profile',
  'statistics',
  'leaders',
  'support',
  'language',
  'refer',
  'about',
  'terms',
  'announcements',
  'notifications',
];

export default function App() {
  const [bootReady, setBootReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [route, setRoute] = useState<ActiveRoute>('play');
  const [returnRoute, setReturnRoute] = useState<ActiveRoute>('play');
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [navCategoryId, setNavCategoryId] = useState<string | null>(null);
  const [navMatchId, setNavMatchId] = useState<string | null>(null);

  const [appSettings, setAppSettings] = useState<AppControlSettings>(DEFAULT_APP_SETTINGS);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [joinedMatches, setJoinedMatches] = useState<TournamentMatch[]>([]);
  const [matchStats, setMatchStats] = useState<MatchStatEntry[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [recentWithdrawals, setRecentWithdrawals] = useState<WithdrawalTicker[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [showAdminPanel, setShowAdminPanel] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'),
  );

  useEffect(() => {
    const onPopState = () => {
      setShowAdminPanel(window.location.pathname.startsWith('/admin'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openAdminConsole = () => {
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    setShowAdminPanel(true);
  };

  const closeAdminConsole = () => {
    if (window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/');
    }
    setShowAdminPanel(false);
  };

  const loadBootstrap = useCallback(async () => {
    const data = await fetchBootstrap();
    setCategories(data.categories);
    setMatches(data.matches);
    setLeaderboard(data.leaderboard);
    setFeedbacks(data.feedbacks);
    setRecentWithdrawals(data.recentWithdrawals);
    setAnnouncements(data.announcements);
    setBanners(data.banners || []);
    setNotifications(data.notifications || []);
    if (data.appSettings) {
      setAppSettings(data.appSettings);
    }
  }, []);

  // Initial public bootstrap + persistent token restore
  useEffect(() => {
    let active = true;
    const init = async () => {
      await loadBootstrap();
      if (hasAuthToken()) {
        try {
          const meData = await fetchMe();
          if (!active) return;
          setUser(meData.user);
          setTransactions(meData.transactions);
          setDeposits(meData.deposits || []);
          setWithdrawals(meData.withdrawals || []);
          setMatchStats(meData.matchStats);
          setJoinedMatches(meData.joinedMatches);
          setTickets(meData.tickets || []);
          setReferrals(meData.referrals || []);
        } catch {
          // Expired or invalid token cleared by apiService
        }
      }
    };

    init()
      .catch((err) => {
        if (active) {
          setBootError(
            err instanceof Error ? err.message : 'Unable to connect to ZoneX Arena server.',
          );
        }
      })
      .finally(() => {
        if (active) setBootReady(true);
      });

    return () => {
      active = false;
    };
  }, [loadBootstrap]);

  const isAuthedRef = useRef(false);
  isAuthedRef.current = Boolean(user?.id);

  const refreshMeOnly = useCallback(async () => {
    if (!isAuthedRef.current) return;
    try {
      const meData = await fetchMe();
      if (!isAuthedRef.current) return;
      setUser(meData.user);
      setTransactions(meData.transactions);
      setDeposits(meData.deposits || []);
      setWithdrawals(meData.withdrawals || []);
      setMatchStats(meData.matchStats);
      setJoinedMatches(meData.joinedMatches);
      setTickets(meData.tickets || []);
      setReferrals(meData.referrals || []);
    } catch {
      // Ignore transient background refresh errors
    }
  }, []);

  // Live WebSocket ticker for withdrawals, feedbacks, leaderboard, and live user stats
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live`;
    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            feedbacks?: FeedbackEntry[];
            recentWithdrawals?: WithdrawalTicker[];
            leaderboard?: LeaderboardEntry[];
          };
          if (Array.isArray(msg.feedbacks)) {
            setFeedbacks(msg.feedbacks);
          }
          if (Array.isArray(msg.recentWithdrawals)) {
            setRecentWithdrawals(msg.recentWithdrawals);
          }
          if (Array.isArray(msg.leaderboard)) {
            setLeaderboard(msg.leaderboard);
          }
          if (msg.type === 'leaderboard:updated' && isAuthedRef.current) {
            void refreshMeOnly();
          }
          if (msg.type === 'bootstrap:updated') {
            void loadBootstrap().catch(() => {});
            if (isAuthedRef.current) {
              void refreshMeOnly();
            }
          }
        } catch {
          // Ignore malformed message
        }
      };
    } catch {
      // Ignore WebSocket errors if unsupported
    }
    return () => {
      socket?.close();
    };
  }, [loadBootstrap, refreshMeOnly]);

  // Keep stats & wallet synced on focus, tab switch, and route change
  useEffect(() => {
    if (!user?.id) return;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshMeOnly();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshMeOnly();
      }
    }, 15000);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(interval);
    };
  }, [user?.id, refreshMeOnly]);

  useEffect(() => {
    if (!user?.id) return;
    if (
      route === 'play' ||
      route === 'account' ||
      route === 'profile' ||
      route === 'statistics' ||
      route === 'wallet'
    ) {
      void refreshMeOnly();
    }
  }, [route, user?.id, refreshMeOnly]);

  // Sync dark mode class
  useEffect(() => {
    if (user?.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [user?.darkMode]);

  const syncAuthenticatedUser = useCallback(async () => {
    const [meData] = await Promise.all([fetchMe(), loadBootstrap()]);
    setUser(meData.user);
    setTransactions(meData.transactions);
    setDeposits(meData.deposits || []);
    setWithdrawals(meData.withdrawals || []);
    setMatchStats(meData.matchStats);
    setJoinedMatches(meData.joinedMatches);
    setTickets(meData.tickets || []);
    setReferrals(meData.referrals || []);
  }, [loadBootstrap]);

  const handleAuthenticated = async (authedUser: UserProfile) => {
    setUser(authedUser);
    await syncAuthenticatedUser();
  };

  const openModalOrWallet = (m: ModalType) => {
    if (m === 'pvt_rules') {
      if (!SUB_ROUTES.includes(route)) {
        setReturnRoute(route);
      }
      setActiveModal(null);
      setRoute('announcements');
      return;
    }
    if (
      m === 'wallet' ||
      m === 'profile' ||
      m === 'statistics' ||
      m === 'leaders' ||
      m === 'support' ||
      m === 'language' ||
      m === 'refer' ||
      m === 'about' ||
      m === 'terms' ||
      m === 'announcements' ||
      m === 'notifications'
    ) {
      if (m === 'notifications') {
        setReadNotificationIds(notifications.map((n) => n.id));
      }
      if (m === 'leaders') {
        void loadBootstrap().catch(() => {});
      }
      if (!SUB_ROUTES.includes(route)) {
        setReturnRoute(route);
      }
      setActiveModal(null);
      setRoute(m);
      return;
    }
    setActiveModal(m);
  };

  const handleLogout = async () => {
    await logoutAccount().catch(() => {});
    setUser(null);
    setTransactions([]);
    setDeposits([]);
    setWithdrawals([]);
    setMatchStats([]);
    setJoinedMatches([]);
    setTickets([]);
    setReferrals([]);
    setActiveModal(null);
    setRoute('play');
    setReturnRoute('play');
    document.documentElement.classList.remove('dark');
    void loadBootstrap().catch(() => {});
  };

  const handleJoinMatch = async (
    matchId: string,
    inGameName: string,
    uid: string,
    position?: number,
  ) => {
    const res = await joinTournamentMatch({ matchId, inGameName, uid, position });
    setUser(res.user);
    setTransactions(res.transactions);
    setMatchStats(res.matchStats);
    if (Array.isArray(res.leaderboard)) {
      setLeaderboard(res.leaderboard);
    }
    setMatches((prev) => prev.map((m) => (m.id === res.match.id ? res.match : m)));
    setJoinedMatches((prev) => {
      const exists = prev.some((m) => m.id === res.match.id);
      return exists
        ? prev.map((m) => (m.id === res.match.id ? res.match : m))
        : [res.match, ...prev];
    });
  };

  const handleCreatePrivateContest = async (payload: {
    title: string;
    teamType: '1v1' | '2v2' | '4v4';
    entryFee: number;
    map: string;
  }): Promise<TournamentMatch | null> => {
    const res = await createPrivateContest(payload);
    setMatches((prev) => [res.match, ...prev.filter((m) => m.id !== res.match.id)]);
    return res.match;
  };

  const handleFindPrivateByCode = async (inviteCode: string): Promise<TournamentMatch | null> => {
    const res = await findPrivateContestByCode(inviteCode);
    setMatches((prev) => {
      const exists = prev.some((m) => m.id === res.match.id);
      return exists
        ? prev.map((m) => (m.id === res.match.id ? res.match : m))
        : [res.match, ...prev];
    });
    return res.match;
  };

  const handleDeposit = async (
    amount: number,
    method: string,
    utr?: string,
    screenshotUrl?: string,
  ) => {
    const res = await submitDeposit({ amount, method, utr, screenshotUrl });
    setUser(res.user);
    setDeposits(res.deposits || []);
    setTransactions(res.transactions);
  };

  const handleWithdraw = async (amount: number, payload: WithdrawPayload) => {
    const body =
      typeof payload === 'string'
        ? { amount, method: 'UPI' as const, upiId: payload }
        : { amount, ...payload };
    const res = await submitWithdrawal(body);
    setUser(res.user);
    setWithdrawals(res.withdrawals || []);
    setTransactions(res.transactions);
    setRecentWithdrawals(res.recentWithdrawals);
  };

  const handleSubmitPromo = async (videoUrl: string, channelName: string) => {
    await submitPromo(videoUrl, channelName);
  };

  const handleSubmitFeedback = async (rating: number, comment: string) => {
    const res = await submitFeedback(rating, comment);
    setFeedbacks(res.feedbacks);
  };

  const handleSubmitTicket = async (subject: string, message: string) => {
    const res = await submitSupportTicket(subject, message);
    setTickets(res.tickets);
  };

  const handleRedeemPromoCode = async (code: string) => {
    const res = await redeemPromoCode(code);
    setUser(res.user);
    setTransactions(res.transactions);
    return { message: res.message };
  };

  const handlePatchUser = async (patch: {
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
  }) => {
    const res = await updateMe(patch);
    setUser(res.user);
  };

  const handleChangePassword = async (oldPassword: string, newPassword: string) => {
    await changePassword(oldPassword, newPassword);
  };

  if (!bootReady) {
    return (
      <div className="min-h-screen bg-[#0B0C10] text-white flex flex-col items-center justify-center gap-3">
        <div className="w-16 h-16 rounded-full bg-black border border-zinc-800 overflow-hidden flex items-center justify-center shadow-lg">
          <SkillClashEmblem className="w-full h-full" />
        </div>
        <span className="font-display font-extrabold text-xl tracking-tight">ZoneX Arena</span>
        <span className="text-xs text-zinc-400">Connecting to ZoneX Arena...</span>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#0B0C10] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-black border border-zinc-800 overflow-hidden flex items-center justify-center shadow-lg">
          <SkillClashEmblem className="w-full h-full" />
        </div>
        <div className="space-y-1 max-w-sm">
          <h1 className="font-display font-extrabold text-xl tracking-tight">ZoneX Arena</h1>
          <p className="text-sm text-zinc-400">{bootError}</p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-5 h-11 rounded-md bg-[#54E397] hover:bg-[#43d688] text-zinc-950 font-bold text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  if (showAdminPanel) {
    return (
      <AdminShell
        currentUser={user}
        onExitToUserApp={closeAdminConsole}
        onUserDataMutated={() => {
          void loadBootstrap().catch(() => {});
          if (isAuthedRef.current) {
            void refreshMeOnly();
          }
        }}
      />
    );
  }

  if (!user) {
    return (
      <AuthScreens
        initialMode="login"
        registrationsEnabled={appSettings.registrationsEnabled}
        guestLoginEnabled={appSettings.guestLoginEnabled !== false}
        supportEmail={appSettings.supportEmail}
        supportTelegram={appSettings.supportTelegram}
        onAuthenticated={handleAuthenticated}
        onOpenAdmin={openAdminConsole}
      />
    );
  }

  if (user.status === 'Banned' && user.role !== 'admin' && user.role !== 'super_admin') {
    return (
      <div className="min-h-screen bg-[#0B0C10] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="w-14 h-14 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-sm">
          <h1 className="font-display font-extrabold text-xl tracking-tight">Account Suspended</h1>
          <p className="text-sm text-zinc-400">
            Your ZoneX Arena account ({user.username}) has been flagged for FairPlay policy review.
            Contact Customer Support if you believe this is an error.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="px-5 h-11 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm"
        >
          Logout
        </button>
      </div>
    );
  }

  if (appSettings.maintenanceMode && user.role !== 'admin' && user.role !== 'super_admin') {
    return (
      <div className="min-h-screen bg-[#0B0C10] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
          <Wrench className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-sm">
          <h1 className="font-display font-extrabold text-xl tracking-tight">
            Scheduled Maintenance
          </h1>
          <p className="text-sm text-zinc-400">
            {appSettings.maintenanceMessage ||
              'ZoneX Arena servers are currently upgrading for smoother tournaments. Please check back shortly!'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="px-5 h-11 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm"
        >
          Logout
        </button>
      </div>
    );
  }

  const showBottomNav = route === 'play' || route === 'more' || route === 'account';

  return (
    <div className="min-h-screen bg-[#F5F6FA] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden lg:block sticky top-0 z-40 bg-[#0B0C10] text-white border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute('play')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-full bg-black border border-zinc-700 overflow-hidden flex items-center justify-center">
              <SkillClashEmblem className="w-full h-full" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight">ZoneX Arena</span>
          </button>

          <nav className="flex items-center gap-7 text-sm font-medium">
            {[
              { id: 'play', label: 'Play' },
              { id: 'tournaments', label: 'Tournaments' },
              { id: 'contests', label: 'Contests' },
              { id: 'my_matches', label: 'My Matches' },
              { id: 'more', label: 'More' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id as ActiveRoute)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route === item.id
                    ? 'text-white border-emerald-400 font-semibold'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setRoute('account')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                route === 'account'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {user.username}
            </button>
            <button
              type="button"
              onClick={() => openModalOrWallet('wallet')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#54E397] hover:bg-[#43d688] text-zinc-950 font-extrabold text-xs font-mono-num whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Wallet ₹{user.balance.toFixed(2)}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Views */}
      {route === 'play' && (
        <HomePlayView
          user={user}
          joinedMatches={joinedMatches}
          feedbacks={feedbacks}
          recentWithdrawals={recentWithdrawals}
          announcements={announcements}
          banners={banners}
          notifications={notifications}
          unreadNotificationsCount={
            notifications.filter((n) => !readNotificationIds.includes(n.id)).length
          }
          onOpenTournaments={() => {
            setNavCategoryId(null);
            setNavMatchId(null);
            setRoute('tournaments');
          }}
          onOpenContests={() => {
            setNavCategoryId(null);
            setNavMatchId(null);
            setRoute('contests');
          }}
          onOpenMatch={(matchId) => {
            const targetMatch = matches.find((m) => m.id === matchId);
            const targetCat = targetMatch
              ? categories.find((c) => c.id === targetMatch.categoryId)
              : undefined;
            setNavCategoryId(targetMatch?.categoryId || null);
            setNavMatchId(matchId);
            setRoute(targetCat?.isPrivateContest ? 'contests' : 'tournaments');
          }}
          onOpenMyMatches={() => setRoute('my_matches')}
          onOpenModal={openModalOrWallet}
        />
      )}

      {(route === 'tournaments' || route === 'contests') && (
        <TournamentsView
          mode={route}
          categories={categories}
          matches={matches}
          user={user}
          initialCategoryId={navCategoryId}
          initialMatchId={navMatchId}
          onClearInitialTarget={() => {
            setNavCategoryId(null);
            setNavMatchId(null);
          }}
          onBack={() => setRoute('play')}
          onJoinMatch={handleJoinMatch}
          onSaveGameDetails={(savedGameName, savedGameUid) =>
            handlePatchUser({ savedGameName, savedGameUid })
          }
          onCreatePrivateContest={handleCreatePrivateContest}
          onFindPrivateByCode={handleFindPrivateByCode}
          onOpenWallet={() => openModalOrWallet('wallet')}
          onOpenSupport={() => openModalOrWallet('support')}
        />
      )}

      {route === 'my_matches' && (
        <MyMatchesView
          user={user}
          joinedMatches={joinedMatches}
          onBack={() => setRoute('play')}
          onExploreTournaments={() => setRoute('tournaments')}
          onOpenWallet={() => openModalOrWallet('wallet')}
        />
      )}

      {route === 'wallet' && (
        <MyWalletView
          user={user}
          transactions={transactions}
          deposits={deposits}
          withdrawals={withdrawals}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'play' : returnRoute)}
          onDeposit={handleDeposit}
          onWithdraw={handleWithdraw}
          onRedeemPromoCode={handleRedeemPromoCode}
          onOpenSupport={() => openModalOrWallet('support')}
          minWithdrawal={appSettings.minWithdrawal}
          maxWithdrawal={appSettings.maxWithdrawal}
          minAddCoins={appSettings.minAddCoins}
          maxAddCoins={appSettings.maxAddCoins}
          coinsPerRupee={appSettings.coinsPerRupee}
          coinPackages={appSettings.coinPackages}
          merchantUpiId={appSettings.merchantUpiId}
          upiLabel={appSettings.upiLabel}
          customQrUrl={appSettings.customQrUrl}
          upiInstructions={appSettings.upiInstructions}
        />
      )}

      {route === 'profile' && (
        <MyProfileView
          user={user}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          onUpdateProfile={(patch) => handlePatchUser(patch)}
          onChangePassword={handleChangePassword}
        />
      )}

      {route === 'statistics' && (
        <MyStatisticsView
          stats={matchStats}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
        />
      )}

      {route === 'leaders' && (
        <TopPlayersView
          user={user}
          leaderboard={leaderboard}
          leaderboardConfig={appSettings.leaderboardConfig}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'play' : returnRoute)}
        />
      )}

      {route === 'support' && (
        <CustomerSupportView
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          supportEmail={appSettings.supportEmail}
          supportTelegram={appSettings.supportTelegram}
          supportAddress={appSettings.supportAddress}
          supportHours={appSettings.supportHours}
          tickets={tickets}
          onSubmitTicket={handleSubmitTicket}
        />
      )}

      {route === 'language' && (
        <ChooseLanguageView
          currentLanguage={user.language}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          onContinue={async (language) => {
            await handlePatchUser({ language });
          }}
        />
      )}

      {route === 'refer' && (
        <ReferAndEarnView
          user={user}
          appSettings={appSettings}
          referrals={referrals}
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'play' : returnRoute)}
        />
      )}

      {route === 'about' && (
        <AboutView
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          aboutContent={appSettings.aboutContent}
        />
      )}

      {route === 'terms' && (
        <TermsView
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          termsContent={appSettings.termsContent}
        />
      )}

      {route === 'announcements' && (
        <AnnouncementView
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'account' : returnRoute)}
          announcements={announcements}
          notifications={notifications}
        />
      )}

      {route === 'notifications' && (
        <NotificationsView
          onBack={() => setRoute(SUB_ROUTES.includes(returnRoute) ? 'play' : returnRoute)}
          notifications={notifications}
          announcements={announcements}
          onOpenAnnouncements={() => setRoute('announcements')}
        />
      )}

      {route === 'more' && <MoreView user={user} onOpenModal={openModalOrWallet} />}

      {route === 'account' && (
        <AccountView
          user={user}
          onToggleDarkMode={(next) => {
            void handlePatchUser({ darkMode: next }).catch(() => {});
          }}
          onOpenMyMatches={() => setRoute('my_matches')}
          onOpenModal={openModalOrWallet}
          onOpenAdmin={openAdminConsole}
          onLogout={handleLogout}
        />
      )}

      {/* Mobile Bottom Tab Bar */}
      {showBottomNav && (
        <nav
          aria-label="Primary mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0C10] text-white border-t border-zinc-800 pb-safe"
        >
          <div className="grid grid-cols-3 items-center h-16 max-w-lg mx-auto relative">
            <button
              type="button"
              onClick={() => setRoute('more')}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px]"
            >
              <GoldCoinIcon className="w-6 h-6" />
              <span
                className={`text-[11px] font-semibold ${
                  route === 'more' ? 'text-white' : 'text-zinc-400'
                }`}
              >
                More
              </span>
            </button>

            <div className="flex flex-col items-center justify-center relative">
              <button
                type="button"
                onClick={() => setRoute('play')}
                aria-label="Play"
                className={`-mt-6 w-14 h-14 rounded-full bg-black border-3 overflow-hidden flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                  route === 'play' ? 'border-white' : 'border-zinc-500'
                }`}
              >
                <SkillClashEmblem className="w-full h-full" />
              </button>
              <span
                className={`text-[11px] font-semibold mt-0.5 ${
                  route === 'play' ? 'text-white' : 'text-zinc-400'
                }`}
              >
                Play
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRoute('account')}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px]"
            >
              <User
                className={`w-5 h-5 ${route === 'account' ? 'text-white' : 'text-zinc-300'}`}
              />
              <span
                className={`text-[11px] font-semibold ${
                  route === 'account' ? 'text-white' : 'text-zinc-400'
                }`}
              >
                Account
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Action Modals */}
      <ActionModals
        modal={activeModal}
        onClose={() => setActiveModal(null)}
        user={user}
        transactions={transactions}
        feedbacks={feedbacks}
        promoChallengeEnabled={appSettings.promoChallengeEnabled !== false}
        promoChallengeReward={appSettings.promoChallengeReward ?? 250}
        onSubmitPromo={handleSubmitPromo}
        onSubmitFeedback={handleSubmitFeedback}
        onOpenWallet={() => openModalOrWallet('wallet')}
      />
    </div>
  );
}
