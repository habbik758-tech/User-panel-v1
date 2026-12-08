import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Flag,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAdminAnnouncement,
  createAdminBanner,
  createAdminCategory,
  createAdminNotification,
  createAdminPromoCode,
  deleteAdminAnnouncement,
  deleteAdminBanner,
  deleteAdminCategory,
  deleteAdminFeedback,
  deleteAdminNotification,
  deleteAdminPromoCode,
  fetchAdminAnnouncements,
  fetchAdminAuditLogs,
  fetchAdminBanners,
  fetchAdminCategories,
  fetchAdminFeedbacks,
  fetchAdminLeaderboard,
  fetchAdminNotifications,
  fetchAdminPromoCodes,
  fetchAdminPromos,
  fetchAdminReferrals,
  fetchAdminSettings,
  fetchAdminTickets,
  reviewAdminPromo,
  saveAdminSettings,
  updateAdminBanner,
  updateAdminLeaderboard,
  updateAdminPromoCode,
  updateAdminReferral,
  updateAdminTicket,
} from '../../services/adminApi';
import type {
  AnnouncementItem,
  AppControlSettings,
  AppNotification,
  AuditLogEntry,
  BannerItem,
  FeedbackEntry,
  LeaderboardEntry,
  PromoCodeItem,
  PromoSubmission,
  ReferralRecord,
  SupportTicket,
  TournamentCategory,
} from '../../types';

type ControlSection =
  | 'app'
  | 'content'
  | 'comms'
  | 'support'
  | 'promos'
  | 'referrals'
  | 'pages'
  | 'audit';

export const AdminControlsTab: React.FC = () => {
  const [section, setSection] = useState<ControlSection>('app');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Loaded datasets
  const [settings, setSettings] = useState<AppControlSettings | null>(null);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [promos, setPromos] = useState<PromoSubmission[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Inline creation states
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerBadge, setBannerBadge] = useState('FEATURED');
  const [bannerImage, setBannerImage] = useState('');

  const [catTitle, setCatTitle] = useState('');
  const [catTag, setCatTag] = useState('');
  const [catBadge, setCatBadge] = useState('NEW');
  const [catPrivate, setCatPrivate] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState('Update');
  const [annPinned, setAnnPinned] = useState(true);

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifTarget, setNotifTarget] = useState('');

  const [ticketReply, setTicketReply] = useState<Record<string, string>>({});

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoCodeReward, setPromoCodeReward] = useState('25');
  const [promoCodeWallet, setPromoCodeWallet] = useState<'bonusBalance' | 'depositedBalance' | 'winningBalance'>('bonusBalance');
  const [promoCodeMaxUses, setPromoCodeMaxUses] = useState('100');

  const [lbUsername, setLbUsername] = useState('');
  const [lbGameId, setLbGameId] = useState('');
  const [lbMatches, setLbMatches] = useState('10');
  const [lbKills, setLbKills] = useState('30');
  const [lbWinnings, setLbWinnings] = useState('500');
  const [lbTier, setLbTier] = useState('Grandmaster');

  const [aboutHeadline, setAboutHeadline] = useState('');
  const [aboutBody, setAboutBody] = useState('');
  const [termsUpdated, setTermsUpdated] = useState('');
  const [termsText, setTermsText] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        sRes,
        bRes,
        cRes,
        aRes,
        nRes,
        tRes,
        fRes,
        pRes,
        pcRes,
        rRes,
        lRes,
        auRes,
      ] = await Promise.all([
        fetchAdminSettings(),
        fetchAdminBanners(),
        fetchAdminCategories(),
        fetchAdminAnnouncements(),
        fetchAdminNotifications(),
        fetchAdminTickets(),
        fetchAdminFeedbacks(),
        fetchAdminPromos(),
        fetchAdminPromoCodes(),
        fetchAdminReferrals(),
        fetchAdminLeaderboard(),
        fetchAdminAuditLogs(),
      ]);
      setSettings(sRes.settings);
      setAboutHeadline(sRes.settings.aboutContent?.headline || 'About ZoneX Arena');
      setAboutBody(sRes.settings.aboutContent?.body || '');
      setTermsUpdated(sRes.settings.termsContent?.lastUpdated || '2026-12-08');
      setTermsText((sRes.settings.termsContent?.sections || []).join('\n\n'));
      setBanners(bRes.banners);
      setCategories(cRes.categories);
      setAnnouncements(aRes.announcements);
      setNotifications(nRes.notifications);
      setTickets(tRes.tickets);
      setFeedbacks(fRes.feedbacks);
      setPromos(pRes.promos);
      setPromoCodes(pcRes.promoCodes);
      setReferrals(rRes.referrals);
      setLeaderboard(lRes.leaderboard);
      setAuditLogs(auRes.auditLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin controls');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const patchSettings = async (patch: Partial<AppControlSettings>, msgText: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await saveAdminSettings(patch);
      setSettings(res.settings);
      setNotice(msgText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !settings) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading app controls...</div>;
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">App Controls &amp; Content Studio</h2>
          <p className="text-xs text-slate-400">
            Manage auth toggles, banners, announcements, tickets, promos, referrals, leaderboard &amp; legal pages
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh All</span>
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'app', label: 'App & Auth' },
          { id: 'content', label: 'Banners & Categories' },
          { id: 'comms', label: 'Announcements & Alerts' },
          { id: 'support', label: `Tickets (${tickets.filter((t) => t.status === 'Open').length}) & Feedback` },
          { id: 'promos', label: 'YT & Promo Codes' },
          { id: 'referrals', label: 'Referrals & Leaderboard' },
          { id: 'pages', label: 'About & Terms' },
          { id: 'audit', label: 'Audit Logs' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id as ControlSection)}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap ${
              section === item.id
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-[#0c1322] border border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-emerald-200">
          {notice}
        </div>
      )}

      {/* 1. APP & AUTH TOGGLES */}
      {section === 'app' && settings && (
        <div className="rounded-2xl bg-[#0c1322] border border-slate-800 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between cursor-pointer">
              <span className="font-bold text-white">Maintenance Mode</span>
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
            <label className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between cursor-pointer">
              <span className="font-bold text-white">Registrations Enabled</span>
              <input
                type="checkbox"
                checked={settings.registrationsEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, registrationsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-emerald-400"
              />
            </label>
            <label className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between cursor-pointer">
              <span className="font-bold text-white">Guest Login Enabled</span>
              <input
                type="checkbox"
                checked={settings.guestLoginEnabled !== false}
                onChange={(e) => setSettings({ ...settings, guestLoginEnabled: e.target.checked })}
                className="w-4 h-4 accent-cyan-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-400 mb-1">Maintenance Message</label>
              <input
                type="text"
                value={settings.maintenanceMessage || ''}
                onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Support Email</label>
              <input
                type="text"
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Support Telegram URL</label>
              <input
                type="text"
                value={settings.supportTelegram}
                onChange={(e) => setSettings({ ...settings, supportTelegram: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Support Banner / Address</label>
              <input
                type="text"
                value={settings.supportAddress || ''}
                onChange={(e) => setSettings({ ...settings, supportAddress: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Support Hours / Note</label>
              <input
                type="text"
                value={settings.supportHours || ''}
                onChange={(e) => setSettings({ ...settings, supportHours: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void patchSettings(
                {
                  maintenanceMode: settings.maintenanceMode,
                  maintenanceMessage: settings.maintenanceMessage,
                  registrationsEnabled: settings.registrationsEnabled,
                  guestLoginEnabled: settings.guestLoginEnabled,
                  supportEmail: settings.supportEmail,
                  supportTelegram: settings.supportTelegram,
                  supportAddress: settings.supportAddress,
                  supportHours: settings.supportHours,
                },
                'App & Auth settings saved and synced to User Panel.',
              )
            }
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase"
          >
            <Save className="w-4 h-4" /> Save App Settings
          </button>
        </div>
      )}

      {/* 2. BANNERS & CATEGORIES */}
      {section === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Banners */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Home Banners</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await createAdminBanner({
                    title: bannerTitle,
                    subtitle: bannerSubtitle,
                    badgeText: bannerBadge,
                    imageUrl: bannerImage,
                    active: true,
                  });
                  setBanners(res.banners);
                  setBannerTitle('');
                  setBannerSubtitle('');
                  setBannerImage('');
                  setNotice('Banner created.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed');
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
            >
              <input
                type="text"
                required
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder="Banner Image URL (https://...)"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="Title"
                  className="px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                />
                <input
                  type="text"
                  value={bannerBadge}
                  onChange={(e) => setBannerBadge(e.target.value)}
                  placeholder="Badge"
                  className="px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                />
              </div>
              <input
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Subtitle"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Banner
              </button>
            </form>

            <div className="space-y-2">
              {banners.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {b.title || b.badgeText || b.id}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{b.imageUrl}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminBanner(b.id, { active: !b.active });
                        setBanners((prev) => prev.map((x) => (x.id === b.id ? res.banner : x)));
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-bold ${
                        b.active
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {b.active ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAdminBanner(b.id);
                        setBanners((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                      className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Categories */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Tournament Categories</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await createAdminCategory({
                    title: catTitle,
                    shortTag: catTag || catTitle,
                    badgeLabel: catBadge,
                    isPrivateContest: catPrivate,
                    artVariant: 'battle',
                  });
                  setCategories(res.categories);
                  setCatTitle('');
                  setCatTag('');
                  setNotice('Category created.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed');
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
            >
              <input
                type="text"
                required
                value={catTitle}
                onChange={(e) => setCatTitle(e.target.value)}
                placeholder="Category Title (e.g. BR - SURVIVAL)"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={catTag}
                  onChange={(e) => setCatTag(e.target.value)}
                  placeholder="Short Tag"
                  className="px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                />
                <input
                  type="text"
                  value={catBadge}
                  onChange={(e) => setCatBadge(e.target.value)}
                  placeholder="Badge Label"
                  className="px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={catPrivate}
                    onChange={(e) => setCatPrivate(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  Private Contest Category
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Category
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">{c.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {c.badgeLabel} {c.isPrivateContest ? '· Private' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminCategory(c.id);
                      setCategories((prev) => prev.filter((x) => x.id !== c.id));
                    }}
                    className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 3. ANNOUNCEMENTS & NOTIFICATIONS */}
      {section === 'comms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Announcements */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Announcements</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await createAdminAnnouncement({
                    title: annTitle,
                    body: annBody,
                    category: annCategory,
                    pinned: annPinned,
                  });
                  setAnnouncements((prev) => [res.announcement, ...prev]);
                  setAnnTitle('');
                  setAnnBody('');
                  setNotice('Announcement published.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed');
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
            >
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement Title"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <textarea
                rows={2}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Announcement body..."
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={annCategory}
                  onChange={(e) => setAnnCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white w-28"
                />
                <label className="inline-flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  Pinned
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
                >
                  Publish
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">{a.title}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{a.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminAnnouncement(a.id);
                      setAnnouncements((prev) => prev.filter((x) => x.id !== a.id));
                    }}
                    className="p-1.5 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Push Notifications */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">User Notifications</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await createAdminNotification({
                    title: notifTitle,
                    body: notifBody,
                    targetUserId: notifTarget.trim() || 'ALL',
                  });
                  setNotifications((prev) => [res.notification, ...prev]);
                  setNotifTitle('');
                  setNotifBody('');
                  setNotifTarget('');
                  setNotice('Notification sent.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed');
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
            >
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Notification Title"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <textarea
                rows={2}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Notification message..."
                className="w-full px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value)}
                  placeholder="Target userId or ALL"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-extrabold"
                >
                  Send Alert
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">{n.title}</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{n.body}</p>
                    <span className="text-[10px] text-cyan-400">
                      Target: {n.targetUserId || 'ALL'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminNotification(n.id);
                      setNotifications((prev) => prev.filter((x) => x.id !== n.id));
                    }}
                    className="p-1.5 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 4. SUPPORT TICKETS & FEEDBACK */}
      {section === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Support Tickets ({tickets.length})</h3>
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {t.username} · {t.subject}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        t.status === 'Resolved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">{t.message}</p>
                  {t.adminReply && (
                    <div className="p-2 rounded bg-[#0c1322] text-emerald-300 text-[11px]">
                      Reply: {t.adminReply}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ticketReply[t.id] ?? t.adminReply ?? ''}
                      onChange={(e) =>
                        setTicketReply((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Write admin reply..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminTicket(t.id, {
                          status: 'Resolved',
                          adminReply: ticketReply[t.id] ?? t.adminReply ?? '',
                        });
                        setTickets((prev) => prev.map((x) => (x.id === t.id ? res.ticket : x)));
                        setNotice('Ticket reply sent & resolved.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
                    >
                      Reply &amp; Resolve
                    </button>
                  </div>
                </div>
              ))}
              {tickets.length === 0 && <p className="text-slate-500">No support tickets.</p>}
            </div>
          </section>

          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Player Feedback ({feedbacks.length})</h3>
            <div className="space-y-2 max-h-[540px] overflow-y-auto">
              {feedbacks.map((f) => (
                <div
                  key={f.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">
                      {f.username} · <span className="text-amber-400">{'★'.repeat(f.rating)}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">{f.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminFeedback(f.id);
                      setFeedbacks((prev) => prev.filter((x) => x.id !== f.id));
                    }}
                    className="p-1.5 rounded bg-rose-500/20 text-rose-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 5. YT SHORTS CHALLENGES & PROMO CODES */}
      {section === 'promos' && settings && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 flex-wrap">
              <label className="inline-flex items-center gap-2 font-bold text-white">
                <input
                  type="checkbox"
                  checked={settings.promoChallengeEnabled !== false}
                  onChange={(e) =>
                    setSettings({ ...settings, promoChallengeEnabled: e.target.checked })
                  }
                  className="accent-emerald-400"
                />
                YT Challenge Enabled
              </label>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Default YT Reward (₹):</span>
                <input
                  type="number"
                  min={1}
                  value={settings.promoChallengeReward ?? 250}
                  onChange={(e) =>
                    setSettings({ ...settings, promoChallengeReward: Number(e.target.value) })
                  }
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void patchSettings(
                  {
                    promoChallengeEnabled: settings.promoChallengeEnabled,
                    promoChallengeReward: settings.promoChallengeReward,
                  },
                  'YT Challenge settings saved.',
                )
              }
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
            >
              Save Challenge Config
            </button>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* YT Shorts Submissions */}
            <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
              <h3 className="font-extrabold text-sm text-white">
                YT Shorts Submissions ({promos.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {promos.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">
                        {p.channelName} ({p.username || p.userId})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          p.status === 'APPROVED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : p.status === 'REJECTED'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <a
                      href={p.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-cyan-400 hover:underline break-all"
                    >
                      {p.videoUrl}
                    </a>
                    {p.status === 'UNDER_REVIEW' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await reviewAdminPromo(p.id, {
                              action: 'approve',
                              rewardAmount: settings.promoChallengeReward ?? 250,
                            });
                            setPromos((prev) => prev.map((x) => (x.id === p.id ? res.promo : x)));
                            setNotice('YT Challenge approved & rewarded.');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve (₹
                          {settings.promoChallengeReward ?? 250})
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await reviewAdminPromo(p.id, { action: 'reject' });
                            setPromos((prev) => prev.map((x) => (x.id === p.id ? res.promo : x)));
                            setNotice('YT Challenge rejected.');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500 text-white font-extrabold"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {promos.length === 0 && (
                  <p className="text-slate-500">No YouTube Shorts submissions yet.</p>
                )}
              </div>
            </section>

            {/* Promo Codes */}
            <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
              <h3 className="font-extrabold text-sm text-white">Promo Codes</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSaving(true);
                  try {
                    const res = await createAdminPromoCode({
                      code: promoCodeInput.trim().toUpperCase(),
                      rewardAmount: Number(promoCodeReward),
                      rewardWallet: promoCodeWallet,
                      maxUses: Number(promoCodeMaxUses),
                      active: true,
                    });
                    setPromoCodes((prev) => [res.promoCode, ...prev]);
                    setPromoCodeInput('');
                    setNotice(`Promo code ${res.promoCode.code} created.`);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
              >
                <input
                  type="text"
                  required
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  placeholder="CODE25"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white font-mono-num uppercase"
                />
                <input
                  type="number"
                  min={1}
                  value={promoCodeReward}
                  onChange={(e) => setPromoCodeReward(e.target.value)}
                  placeholder="Reward ₹"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white font-mono-num"
                />
                <select
                  value={promoCodeWallet}
                  onChange={(e) =>
                    setPromoCodeWallet(
                      e.target.value as 'bonusBalance' | 'depositedBalance' | 'winningBalance',
                    )
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white"
                >
                  <option value="bonusBalance">Bonus</option>
                  <option value="depositedBalance">Play Wallet</option>
                  <option value="winningBalance">Winning</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={promoCodeMaxUses}
                  onChange={(e) => setPromoCodeMaxUses(e.target.value)}
                  placeholder="Max Uses"
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c1322] border border-slate-800 text-white font-mono-num"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="sm:col-span-4 px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
                >
                  + Create Promo Code
                </button>
              </form>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {promoCodes.map((pc) => (
                  <div
                    key={pc.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-mono-num font-bold text-white">
                        {pc.code} · ₹{pc.rewardAmount} ({pc.rewardWallet})
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Uses: {pc.usedCount}/{pc.maxUses}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateAdminPromoCode(pc.id, { active: !pc.active });
                          setPromoCodes((prev) =>
                            prev.map((x) => (x.id === pc.id ? res.promoCode : x)),
                          );
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          pc.active
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {pc.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAdminPromoCode(pc.id);
                          setPromoCodes((prev) => prev.filter((x) => x.id !== pc.id));
                        }}
                        className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* 6. REFERRALS & LEADERBOARD */}
      {section === 'referrals' && settings && (
        <div className="space-y-4">
          {/* Referral Config */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <h3 className="font-extrabold text-sm text-white">Referral Program Rules</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <label className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-white font-bold">
                <span>Enabled</span>
                <input
                  type="checkbox"
                  checked={settings.referralEnabled !== false}
                  onChange={(e) => setSettings({ ...settings, referralEnabled: e.target.checked })}
                  className="accent-emerald-400"
                />
              </label>
              <div>
                <label className="block text-slate-400 mb-1">Owner Bonus (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settings.referralOwnerBonus ?? 15}
                  onChange={(e) =>
                    setSettings({ ...settings, referralOwnerBonus: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Friend Bonus (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settings.referralFriendBonus ?? 10}
                  onChange={(e) =>
                    setSettings({ ...settings, referralFriendBonus: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Trigger</label>
                <select
                  value={settings.referralRewardTrigger || 'FIRST_JOIN'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      referralRewardTrigger: e.target.value as
                        | 'SIGNUP'
                        | 'FIRST_JOIN'
                        | 'FIRST_DEPOSIT',
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="SIGNUP">SIGNUP</option>
                  <option value="FIRST_JOIN">FIRST_JOIN</option>
                  <option value="FIRST_DEPOSIT">FIRST_DEPOSIT</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Max Per User</label>
                <input
                  type="number"
                  min={1}
                  value={settings.maxReferralsPerUser ?? 50}
                  onChange={(e) =>
                    setSettings({ ...settings, maxReferralsPerUser: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={settings.referralHeadline || ''}
                onChange={(e) => setSettings({ ...settings, referralHeadline: e.target.value })}
                placeholder="Referral Headline"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
              <input
                type="text"
                value={settings.referralSubheadline || ''}
                onChange={(e) => setSettings({ ...settings, referralSubheadline: e.target.value })}
                placeholder="Referral Subheadline"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                void patchSettings(
                  {
                    referralEnabled: settings.referralEnabled,
                    referralOwnerBonus: settings.referralOwnerBonus,
                    referralFriendBonus: settings.referralFriendBonus,
                    referralRewardTrigger: settings.referralRewardTrigger,
                    maxReferralsPerUser: settings.maxReferralsPerUser,
                    referralHeadline: settings.referralHeadline,
                    referralSubheadline: settings.referralSubheadline,
                  },
                  'Referral rules updated.',
                )
              }
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
            >
              Save Referral Rules
            </button>

            {/* Referral Records */}
            <div className="pt-2 space-y-2 max-h-60 overflow-y-auto">
              {referrals.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white">
                      {r.referrerUsername} → {r.referredUsername} ({r.status})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Trigger: {r.trigger} · Owner ₹{r.ownerBonus} / Friend ₹{r.friendBonus}
                      {r.flagReason ? ` · ${r.flagReason}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {r.status !== 'Credited' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateAdminReferral(r.id, { action: 'credit' });
                          setReferrals((prev) => prev.map((x) => (x.id === r.id ? res.referral : x)));
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 font-bold"
                      >
                        Credit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminReferral(r.id, {
                          action: 'flag',
                          flagReason: 'Suspicious referral pattern',
                        });
                        setReferrals((prev) => prev.map((x) => (x.id === r.id ? res.referral : x)));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 font-bold"
                    >
                      <Flag className="w-3 h-3" /> Flag
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminReferral(r.id, {
                          action: 'revoke',
                          flagReason: 'Revoked by Admin',
                        });
                        setReferrals((prev) => prev.map((x) => (x.id === r.id ? res.referral : x)));
                      }}
                      className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 font-bold"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
              {referrals.length === 0 && (
                <p className="text-slate-500">No referral records yet.</p>
              )}
            </div>
          </section>

          {/* Leaderboard Controls */}
          <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-white">Leaderboard Rules &amp; Overrides</h3>
              <button
                type="button"
                onClick={async () => {
                  const res = await updateAdminLeaderboard({ action: 'sync' });
                  setLeaderboard(res.leaderboard);
                  setNotice('Leaderboard synced from live player stats.');
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-extrabold"
              >
                Sync From Player Stats
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <label className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-white font-bold">
                <span>Enabled</span>
                <input
                  type="checkbox"
                  checked={settings.leaderboardConfig?.enabled !== false}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      leaderboardConfig: {
                        enabled: e.target.checked,
                        sortBy: settings.leaderboardConfig?.sortBy || 'winnings',
                        seasonLabel: settings.leaderboardConfig?.seasonLabel || 'Season 1',
                      },
                    })
                  }
                  className="accent-emerald-400"
                />
              </label>
              <select
                value={settings.leaderboardConfig?.sortBy || 'winnings'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    leaderboardConfig: {
                      enabled: settings.leaderboardConfig?.enabled !== false,
                      sortBy: e.target.value as 'winnings' | 'kills' | 'matches',
                      seasonLabel: settings.leaderboardConfig?.seasonLabel || 'Season 1',
                    },
                  })
                }
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              >
                <option value="winnings">Sort by Winnings</option>
                <option value="kills">Sort by Kills</option>
                <option value="matches">Sort by Matches</option>
              </select>
              <input
                type="text"
                value={settings.leaderboardConfig?.seasonLabel || 'Season 1'}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    leaderboardConfig: {
                      enabled: settings.leaderboardConfig?.enabled !== false,
                      sortBy: settings.leaderboardConfig?.sortBy || 'winnings',
                      seasonLabel: e.target.value,
                    },
                  })
                }
                placeholder="Season Label"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
              <button
                type="button"
                onClick={() =>
                  void patchSettings(
                    { leaderboardConfig: settings.leaderboardConfig },
                    'Leaderboard config saved.',
                  )
                }
                className="px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold"
              >
                Save LB Config
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await updateAdminLeaderboard({
                  action: 'upsert',
                  entry: {
                    username: lbUsername.trim(),
                    gameId: lbGameId.trim() || lbUsername.trim(),
                    matches: Number(lbMatches),
                    kills: Number(lbKills),
                    winnings: Number(lbWinnings),
                    tier: lbTier.trim() || 'Gold',
                  },
                });
                setLeaderboard(res.leaderboard);
                setLbUsername('');
                setLbGameId('');
                setNotice('Leaderboard entry updated.');
              }}
              className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
            >
              <input
                type="text"
                required
                value={lbUsername}
                onChange={(e) => setLbUsername(e.target.value)}
                placeholder="Username"
                className="px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-800 text-white"
              />
              <input
                type="text"
                value={lbGameId}
                onChange={(e) => setLbGameId(e.target.value)}
                placeholder="Display Name"
                className="px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-800 text-white"
              />
              <input
                type="number"
                value={lbMatches}
                onChange={(e) => setLbMatches(e.target.value)}
                placeholder="Matches"
                className="px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-800 text-white font-mono-num"
              />
              <input
                type="number"
                value={lbKills}
                onChange={(e) => setLbKills(e.target.value)}
                placeholder="Kills"
                className="px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-800 text-white font-mono-num"
              />
              <input
                type="number"
                value={lbWinnings}
                onChange={(e) => setLbWinnings(e.target.value)}
                placeholder="Winnings"
                className="px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-800 text-white font-mono-num"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-extrabold"
              >
                Upsert Rank
              </button>
            </form>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {leaderboard.map((entry) => (
                <div
                  key={entry.username}
                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-cyan-400 mr-2">#{entry.rank}</span>
                    <span className="font-bold text-white">{entry.gameId || entry.username}</span>
                    <span className="text-slate-400 ml-2">
                      ({entry.matches}M · {entry.kills}K · ₹{entry.winnings})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await updateAdminLeaderboard({
                        action: 'delete',
                        username: entry.username,
                      });
                      setLeaderboard(res.leaderboard);
                    }}
                    className="p-1.5 rounded bg-rose-500/20 text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 7. ABOUT US & TERMS */}
      {section === 'pages' && (
        <div className="rounded-2xl bg-[#0c1322] border border-slate-800 p-5 space-y-4">
          <div className="space-y-2">
            <h3 className="font-extrabold text-sm text-white">About Us Content</h3>
            <input
              type="text"
              value={aboutHeadline}
              onChange={(e) => setAboutHeadline(e.target.value)}
              placeholder="Headline"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
            <textarea
              rows={4}
              value={aboutBody}
              onChange={(e) => setAboutBody(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h3 className="font-extrabold text-sm text-white">
              Terms &amp; Conditions (Separate paragraphs with a blank line)
            </h3>
            <input
              type="text"
              value={termsUpdated}
              onChange={(e) => setTermsUpdated(e.target.value)}
              placeholder="Last Updated Date (YYYY-MM-DD)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
            <textarea
              rows={8}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void patchSettings(
                {
                  aboutContent: { headline: aboutHeadline.trim(), body: aboutBody.trim() },
                  termsContent: {
                    lastUpdated: termsUpdated.trim(),
                    sections: termsText
                      .split(/\n\s*\n/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  },
                },
                'About Us and Terms & Conditions updated across User Panel.',
              )
            }
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold uppercase"
          >
            <Save className="w-4 h-4" /> Save Legal Pages
          </button>
        </div>
      )}

      {/* 8. AUDIT LOGS */}
      {section === 'audit' && (
        <div className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-2 max-h-[560px] overflow-y-auto">
          <h3 className="font-extrabold text-sm text-white mb-2">
            Admin Audit Trail ({auditLogs.length})
          </h3>
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3"
            >
              <div>
                <div className="font-bold text-white">{log.summary}</div>
                <div className="text-[11px] text-slate-400">
                  {log.action} · Actor: {log.actorUid} ({log.actorRole})
                </div>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
          {auditLogs.length === 0 && <p className="text-slate-500">No audit entries recorded yet.</p>}
        </div>
      )}
    </div>
  );
};
