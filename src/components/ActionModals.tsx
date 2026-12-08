import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Play,
  Star,
  Wallet,
  X,
  Youtube,
} from 'lucide-react';
import type { ModalType } from './HomePlayView';
import type { FeedbackEntry, UserProfile, WalletTransaction } from '../types';

interface ActionModalsProps {
  modal: ModalType;
  onClose: () => void;
  user: UserProfile;
  transactions: WalletTransaction[];
  feedbacks: FeedbackEntry[];
  promoChallengeEnabled?: boolean;
  promoChallengeReward?: number;
  onSubmitPromo: (videoUrl: string, channelName: string) => Promise<void>;
  onSubmitFeedback: (rating: number, comment: string) => Promise<void>;
  onOpenWallet: () => void;
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  modal,
  onClose,
  user,
  transactions,
  feedbacks,
  promoChallengeEnabled = true,
  promoChallengeReward = 250,
  onSubmitPromo,
  onSubmitFeedback,
  onOpenWallet,
}) => {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // YT Shorts promo
  const [videoUrl, setVideoUrl] = useState('');
  const [channelName, setChannelName] = useState('');

  // Feedback
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');

  useEffect(() => {
    setMsg(null);
    setErr(null);
  }, [modal]);

  if (!modal) return null;

  const titleMap: Partial<Record<Exclude<ModalType, null>, string>> = {
    tutorial: 'App Guide & Tutorial',
    feedback: 'Player Feedback',
    promo_yt: `Create & Earn ₹${promoChallengeReward} Challenge`,
    rewards: 'My Rewards',
    orders: 'My Order & Entry History',
  };

  const title = titleMap[modal];
  if (!title) return null;

  const resetMessages = () => {
    setMsg(null);
    setErr(null);
  };

  const handlePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await onSubmitPromo(videoUrl, channelName);
      setMsg('YT Shorts link submitted! Review takes 24h for 5K+ views verification.');
      setVideoUrl('');
      setChannelName('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await onSubmitFeedback(fbRating, fbComment);
      setMsg('Thanks for sharing your feedback!');
      setFbComment('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to post feedback');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between shrink-0">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {err && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-200">
              {err}
            </div>
          )}
          {msg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-700 dark:text-emerald-200">
              {msg}
            </div>
          )}

          {/* ORDERS / ENTRY HISTORY */}
          {modal === 'orders' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#16181D] text-white p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-zinc-400">Available Wallet Balance</div>
                  <div className="text-2xl font-extrabold font-mono-num mt-0.5">
                    ₹ {user.balance.toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWallet();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#54E397] hover:bg-[#43d688] text-zinc-950 text-xs font-extrabold shrink-0"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Open Wallet</span>
                </button>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {transactions.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 dark:text-zinc-400 py-8">
                    No match orders or wallet transactions yet.
                  </p>
                ) : (
                  transactions.map((tx) => {
                    const isCredit =
                      tx.type === 'DEPOSIT' || tx.type === 'WINNING' || tx.type === 'BONUS';
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/70"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                              isCredit
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {tx.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                              {tx.upiOrRef} · {new Date(tx.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <span
                            className={`text-xs font-extrabold font-mono-num ${
                              tx.status === 'REJECTED'
                                ? 'text-slate-400 line-through'
                                : isCredit
                                  ? 'text-emerald-600'
                                  : 'text-rose-500'
                            }`}
                          >
                            {isCredit ? '+' : '-'}₹{tx.amount.toFixed(1)}
                          </span>
                          {tx.status !== 'SUCCESS' && (
                            <div className="text-[9px] font-bold uppercase text-amber-600">
                              {tx.status}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* YT SHORTS PROMO */}
          {modal === 'promo_yt' && (
            <form onSubmit={handlePromo} className="space-y-3.5">
              {!promoChallengeEnabled && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
                  The YouTube Shorts Challenge is currently paused by the administrator.
                </div>
              )}
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 flex items-start gap-3">
                <Youtube className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 dark:text-zinc-300 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">
                    Get ₹{promoChallengeReward} for 5K+ Views on YT Shorts!
                  </p>
                  <p>
                    Post a ZoneX Arena match clip or app promo on YouTube Shorts and submit your link
                    below.
                  </p>
                </div>
              </div>

              <input
                type="text"
                required
                disabled={!promoChallengeEnabled}
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="Your YouTube Channel Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 disabled:opacity-50"
              />
              <input
                type="url"
                required
                disabled={!promoChallengeEnabled}
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/shorts/..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !promoChallengeEnabled}
                className="w-full h-11 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-extrabold text-xs uppercase"
              >
                {loading ? 'Submitting...' : 'Submit Challenge Entry'}
              </button>
            </form>
          )}

          {/* TUTORIAL */}
          {modal === 'tutorial' && (
            <div className="space-y-3">
              {[
                {
                  step: '01',
                  title: 'Pick Your Tournament Mode',
                  desc: 'Tap Play on Top Games to browse all 13 Free Fire & Clash Squad modes or Pvt Contests.',
                },
                {
                  step: '02',
                  title: 'Enter Free Fire IGN & UID',
                  desc: 'Confirm your slot using wallet coins. Room ID & Password unlock right inside the match card.',
                },
                {
                  step: '03',
                  title: 'Join Room 10 Mins Early & Win',
                  desc: 'Play FairPlay matches, earn per-kill and Booyah rewards, and withdraw instantly via UPI.',
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70 flex items-start gap-3"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#16181D] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {s.step}
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white">{s.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">{s.desc}</p>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-xl bg-[#16181D] text-white font-bold text-xs uppercase flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" /> Got It, Let&apos;s Play
              </button>
            </div>
          )}

          {/* FEEDBACK */}
          {modal === 'feedback' && (
            <div className="space-y-4">
              <form onSubmit={handleFeedback} className="space-y-3">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setFbRating(r)}
                      className="p-1"
                      aria-label={`Rate ${r} stars`}
                    >
                      <Star
                        className={`w-6 h-6 ${
                          r <= fbRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  required
                  rows={3}
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder="Share your feedback about ZoneX Arena..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-[#54E397] text-zinc-950 font-extrabold text-xs uppercase"
                >
                  {loading ? 'Posting...' : 'Submit Feedback'}
                </button>
              </form>

              <div className="space-y-2 max-h-48 overflow-y-auto pt-2 border-t border-slate-100 dark:border-zinc-800">
                {feedbacks.map((f) => (
                  <div key={f.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">{f.username}</span>
                      <span className="text-amber-400">{'★'.repeat(f.rating)}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">{f.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* REWARDS */}
          {modal === 'rewards' && (
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Matches Played', val: String(user.matchesPlayed) },
                { label: 'Total Kills', val: String(user.totalKilled) },
                { label: 'Win Rate', val: `${user.winRate}%` },
                { label: 'Amount Won', val: `₹ ${user.amountWon}` },
                { label: 'Rank Tier', val: user.rankTitle },
                { label: 'Referral Bonus', val: `₹ ${user.referralEarnings}` },
              ].map((s) => (
                <div key={s.label} className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70">
                  <div className="text-xs text-slate-500 dark:text-zinc-400">{s.label}</div>
                  <div className="text-lg font-extrabold font-mono-num text-slate-900 dark:text-white mt-0.5">
                    {s.val}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
