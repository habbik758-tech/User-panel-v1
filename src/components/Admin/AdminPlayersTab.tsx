import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Coins, RefreshCw, Search, Shield, UserCheck, X } from 'lucide-react';
import {
  adjustAdminPlayerWallet,
  fetchAdminPlayerDetail,
  fetchAdminPlayers,
  updateAdminPlayer,
} from '../../services/adminApi';
import type {
  DepositRequest,
  MatchStatEntry,
  ReferralRecord,
  SupportTicket,
  UserProfile,
  UserRole,
  WalletTransaction,
  WithdrawalRequest,
} from '../../types';

interface AdminPlayersTabProps {
  currentAdminRole?: UserRole;
}

export const AdminPlayersTab: React.FC<AdminPlayersTabProps> = ({ currentAdminRole }) => {
  const [players, setPlayers] = useState<UserProfile[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Banned'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected player detail modal
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailPlayer, setDetailPlayer] = useState<UserProfile | null>(null);
  const [detailTx, setDetailTx] = useState<WalletTransaction[]>([]);
  const [detailDeposits, setDetailDeposits] = useState<DepositRequest[]>([]);
  const [detailWithdrawals, setDetailWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [detailStats, setDetailStats] = useState<MatchStatEntry[]>([]);
  const [detailTickets, setDetailTickets] = useState<SupportTicket[]>([]);
  const [detailReferrals, setDetailReferrals] = useState<ReferralRecord[]>([]);

  // Wallet adjustment form
  const [walletAction, setWalletAction] = useState<'credit' | 'debit'>('credit');
  const [walletPocket, setWalletPocket] = useState<
    'depositedBalance' | 'winningBalance' | 'bonusBalance'
  >('bonusBalance');
  const [walletAmount, setWalletAmount] = useState('50');
  const [walletReason, setWalletReason] = useState('Admin adjustment');

  // Editable restriction & stat patch
  const [restrictionReason, setRestrictionReason] = useState('');
  const [editMatches, setEditMatches] = useState('0');
  const [editKills, setEditKills] = useState('0');
  const [editWon, setEditWon] = useState('0');
  const [editRankTitle, setEditRankTitle] = useState('Gold II');
  const [editLevel, setEditLevel] = useState('1');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminPlayers(query, statusFilter);
      setPlayers(res.players);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load players');
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadPlayers();
    }, 180);
    return () => window.clearTimeout(t);
  }, [loadPlayers]);

  const openDetail = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setActionMsg(null);
    setActionErr(null);
    try {
      const res = await fetchAdminPlayerDetail(id);
      setDetailPlayer(res.player);
      setDetailTx(res.transactions || []);
      setDetailDeposits(res.deposits || []);
      setDetailWithdrawals(res.withdrawals || []);
      setDetailStats(res.matchStats || []);
      setDetailTickets(res.tickets || []);
      setDetailReferrals(res.referrals || []);
      setRestrictionReason(res.player.restrictionReason || '');
      setEditMatches(String(res.player.matchesPlayed || 0));
      setEditKills(String(res.player.totalKilled || 0));
      setEditWon(String(res.player.amountWon || 0));
      setEditRankTitle(res.player.rankTitle || 'Bronze');
      setEditLevel(String(res.player.level || 1));
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Unable to load player detail');
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePatchPlayer = async (patch: Parameters<typeof updateAdminPlayer>[1]) => {
    if (!detailPlayer) return;
    setSaving(true);
    setActionMsg(null);
    setActionErr(null);
    try {
      const res = await updateAdminPlayer(detailPlayer.id, patch);
      setDetailPlayer(res.player);
      setPlayers((prev) => prev.map((p) => (p.id === res.player.id ? res.player : p)));
      setActionMsg('Player updated successfully!');
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailPlayer) return;
    setSaving(true);
    setActionMsg(null);
    setActionErr(null);
    try {
      const res = await adjustAdminPlayerWallet(detailPlayer.id, {
        type: walletAction,
        wallet: walletPocket,
        amount: Number(walletAmount),
        reason: walletReason.trim() || 'Admin adjustment',
      });
      setDetailPlayer(res.player);
      setPlayers((prev) => prev.map((p) => (p.id === res.player.id ? res.player : p)));
      setActionMsg(
        `Wallet ${walletAction === 'credit' ? 'credited' : 'debited'} ₹${Number(walletAmount)}.`,
      );
      await openDetail(detailPlayer.id);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Wallet adjustment failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Player Management</h2>
          <p className="text-xs text-slate-400">
            Search users, inspect balances, adjust wallets, ban, or restrict profile/referral access
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPlayers()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username, email, mobile, UID, or IGN..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0c1322] border border-slate-800 text-xs text-white focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5 bg-[#0c1322] border border-slate-800 p-1 rounded-xl">
          {(['ALL', 'Active', 'Banned'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                statusFilter === st ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Players List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {players.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-white text-sm truncate">{p.username}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold uppercase text-cyan-300">
                    {p.role || 'player'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      p.status === 'Banned'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {p.status || 'Active'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {p.email || 'No email'} · {p.countryCode}
                  {p.mobile || 'No mobile'}
                </div>
                {p.savedGameName && (
                  <div className="text-[11px] text-emerald-400 mt-0.5">
                    IGN: {p.savedGameName} {p.savedGameUid ? `(${p.savedGameUid})` : ''}
                  </div>
                )}
              </div>

              <div className="text-right shrink-0">
                <div className="text-sm font-extrabold font-mono-num text-emerald-400">
                  ₹{p.balance.toFixed(1)}
                </div>
                <div className="text-[10px] text-slate-400">
                  {p.matchesPlayed}M · {p.totalKilled}K
                </div>
              </div>
            </div>

            {(p.walletRestricted || p.profileEditRestricted || p.referralSuspended) && (
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                {p.walletRestricted && (
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
                    Wallet Locked
                  </span>
                )}
                {p.profileEditRestricted && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                    Profile Locked
                  </span>
                )}
                {p.referralSuspended && (
                  <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-300">
                    Referrals Suspended
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <span className="text-[10px] font-mono-num text-slate-500">
                UID: {p.playerUid || p.id}
              </span>
              <button
                type="button"
                onClick={() => void openDetail(p.id)}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs"
              >
                Inspect &amp; Manage
              </button>
            </div>
          </div>
        ))}
      </div>

      {!loading && players.length === 0 && (
        <div className="text-center py-12 text-xs text-slate-500">
          No players matched your filters.
        </div>
      )}

      {/* Player Detail Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-3xl bg-[#0c1322] border border-slate-700 rounded-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {detailPlayer ? `Manage ${detailPlayer.username}` : 'Loading Player...'}
                </h3>
                {detailPlayer && (
                  <p className="text-[11px] text-slate-400">
                    ID: {detailPlayer.id} · Ref Code: {detailPlayer.myReferralCode}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {actionErr && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-rose-200">
                  {actionErr}
                </div>
              )}
              {actionMsg && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-emerald-200">
                  {actionMsg}
                </div>
              )}

              {detailLoading || !detailPlayer ? (
                <div className="py-10 text-center text-slate-400">Loading player records...</div>
              ) : (
                <>
                  {/* Wallet Summary & Adjustment */}
                  <section className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-emerald-400" />
                        Wallet Balances
                      </span>
                      <div className="flex flex-wrap gap-3 font-mono-num">
                        <span className="text-slate-300">
                          Deposit: <strong>₹{detailPlayer.depositedBalance}</strong>
                        </span>
                        <span className="text-emerald-400">
                          Winning: <strong>₹{detailPlayer.winningBalance}</strong>
                        </span>
                        <span className="text-cyan-400">
                          Bonus: <strong>₹{detailPlayer.bonusBalance || 0}</strong>
                        </span>
                        <span className="text-white">
                          Total: <strong>₹{detailPlayer.balance}</strong>
                        </span>
                      </div>
                    </div>

                    <form
                      onSubmit={handleWalletSubmit}
                      className="grid grid-cols-1 sm:grid-cols-5 gap-2"
                    >
                      <select
                        value={walletAction}
                        onChange={(e) => setWalletAction(e.target.value as 'credit' | 'debit')}
                        className="px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                      >
                        <option value="credit">Credit (+)</option>
                        <option value="debit">Debit (-)</option>
                      </select>
                      <select
                        value={walletPocket}
                        onChange={(e) =>
                          setWalletPocket(
                            e.target.value as 'depositedBalance' | 'winningBalance' | 'bonusBalance',
                          )
                        }
                        className="px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                      >
                        <option value="bonusBalance">Bonus Wallet</option>
                        <option value="depositedBalance">Play/Deposit</option>
                        <option value="winningBalance">Winning Wallet</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        required
                        value={walletAmount}
                        onChange={(e) => setWalletAmount(e.target.value)}
                        placeholder="Amount"
                        className="px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                      />
                      <input
                        type="text"
                        required
                        value={walletReason}
                        onChange={(e) => setWalletReason(e.target.value)}
                        placeholder="Reason"
                        className="px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase"
                      >
                        Apply
                      </button>
                    </form>
                  </section>

                  {/* Account Status & Restrictions */}
                  <section className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-cyan-400" />
                      Account Status, Restrictions &amp; Role
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          void handlePatchPlayer({
                            status: detailPlayer.status === 'Banned' ? 'Active' : 'Banned',
                            restrictionReason,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-bold ${
                          detailPlayer.status === 'Banned'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}
                      >
                        {detailPlayer.status === 'Banned' ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" /> Unban Player
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5" /> Ban Player
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          void handlePatchPlayer({
                            walletRestricted: !detailPlayer.walletRestricted,
                            restrictionReason,
                          })
                        }
                        className={`px-3 py-2 rounded-lg font-bold border ${
                          detailPlayer.walletRestricted
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {detailPlayer.walletRestricted ? 'Unlock Wallet' : 'Lock Wallet'}
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          void handlePatchPlayer({
                            profileEditRestricted: !detailPlayer.profileEditRestricted,
                            restrictionReason,
                          })
                        }
                        className={`px-3 py-2 rounded-lg font-bold border ${
                          detailPlayer.profileEditRestricted
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {detailPlayer.profileEditRestricted
                          ? 'Unlock Profile Edits'
                          : 'Lock Profile Edits'}
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          void handlePatchPlayer({
                            referralSuspended: !detailPlayer.referralSuspended,
                            restrictionReason,
                          })
                        }
                        className={`px-3 py-2 rounded-lg font-bold border ${
                          detailPlayer.referralSuspended
                            ? 'bg-purple-500/20 border-purple-500/50 text-purple-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {detailPlayer.referralSuspended
                          ? 'Resume Referrals'
                          : 'Suspend Referrals'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={restrictionReason}
                        onChange={(e) => setRestrictionReason(e.target.value)}
                        placeholder="Restriction / FairPlay note shown to user..."
                        className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                      />
                      {currentAdminRole === 'super_admin' && (
                        <select
                          value={detailPlayer.role || 'player'}
                          onChange={(e) =>
                            void handlePatchPlayer({
                              role: e.target.value as 'player' | 'admin' | 'super_admin',
                            })
                          }
                          className="px-3 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                        >
                          <option value="player">Role: player</option>
                          <option value="admin">Role: admin</option>
                          <option value="super_admin">Role: super_admin</option>
                        </select>
                      )}
                    </div>
                  </section>

                  {/* Stats & Rank Editor */}
                  <section className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      Stats &amp; Rank Correction (Auto-syncs Leaderboard)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Matches</label>
                        <input
                          type="number"
                          min={0}
                          value={editMatches}
                          onChange={(e) => setEditMatches(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Total Kills</label>
                        <input
                          type="number"
                          min={0}
                          value={editKills}
                          onChange={(e) => setEditKills(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Amount Won</label>
                        <input
                          type="number"
                          min={0}
                          value={editWon}
                          onChange={(e) => setEditWon(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Rank Tier</label>
                        <input
                          type="text"
                          value={editRankTitle}
                          onChange={(e) => setEditRankTitle(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Level</label>
                        <input
                          type="number"
                          min={1}
                          value={editLevel}
                          onChange={(e) => setEditLevel(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void handlePatchPlayer({
                          matchesPlayed: Number(editMatches),
                          totalKilled: Number(editKills),
                          amountWon: Number(editWon),
                          rankTitle: editRankTitle,
                          level: Number(editLevel),
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold uppercase"
                    >
                      Save Stats &amp; Sync Rank
                    </button>
                  </section>

                  {/* Player History Summary */}
                  <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                      <div className="font-bold text-slate-200">
                        Recent Transactions ({detailTx.length})
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5">
                        {detailTx.slice(0, 10).map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between text-[11px] bg-[#0c1322] p-2 rounded-lg"
                          >
                            <span className="truncate text-slate-300">{t.title}</span>
                            <span className="font-mono-num font-bold text-emerald-400 shrink-0 ml-2">
                              ₹{t.amount} ({t.status})
                            </span>
                          </div>
                        ))}
                        {detailTx.length === 0 && (
                          <p className="text-slate-500">No transactions recorded.</p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                      <div className="font-bold text-slate-200">
                        Activity Summary
                      </div>
                      <div className="space-y-1 text-[11px] text-slate-400">
                        <div>Deposits: {detailDeposits.length}</div>
                        <div>Withdrawals: {detailWithdrawals.length}</div>
                        <div>Match Entries: {detailStats.length}</div>
                        <div>Support Tickets: {detailTickets.length}</div>
                        <div>Referrals Made: {detailReferrals.length}</div>
                      </div>
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
