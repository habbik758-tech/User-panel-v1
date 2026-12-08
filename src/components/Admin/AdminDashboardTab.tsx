import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Coins,
  Gamepad2,
  Headphones,
  RefreshCw,
  Users,
  Youtube,
} from 'lucide-react';
import { fetchAdminDashboard } from '../../services/adminApi';
import type {
  AdminDashboardStats,
  DepositRequest,
  TournamentMatch,
  WithdrawalRequest,
} from '../../types';

export type AdminTabKey = 'dashboard' | 'players' | 'matches' | 'finance' | 'controls';

interface AdminDashboardTabProps {
  onNavigateTab: (tab: AdminTabKey) => void;
}

export const AdminDashboardTab: React.FC<AdminDashboardTabProps> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [recentMatches, setRecentMatches] = useState<TournamentMatch[]>([]);
  const [pendingWithdrawals, setPendingWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [pendingDeposits, setPendingDeposits] = useState<DepositRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDashboard();
      setStats(res.stats);
      setRecentMatches(res.recentMatches || []);
      setPendingWithdrawals(res.pendingWithdrawals || []);
      setPendingDeposits(res.pendingDeposits || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !stats) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading live platform metrics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Platform Overview</h2>
          <p className="text-xs text-slate-400">
            Real-time snapshot connected directly to ZoneX Arena database
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            {
              label: 'Total Players',
              value: stats.totalPlayers,
              icon: Users,
              accent: 'text-cyan-400',
              tab: 'players' as AdminTabKey,
            },
            {
              label: 'Active Matches',
              value: `${stats.activeMatches} / ${stats.totalMatches}`,
              icon: Gamepad2,
              accent: 'text-emerald-400',
              tab: 'matches' as AdminTabKey,
            },
            {
              label: 'Pending Deposits',
              value: stats.pendingDeposits ?? 0,
              icon: Coins,
              accent: 'text-amber-400',
              tab: 'finance' as AdminTabKey,
            },
            {
              label: 'Pending Withdrawals',
              value: stats.pendingWithdrawals,
              icon: AlertCircle,
              accent: 'text-rose-400',
              tab: 'finance' as AdminTabKey,
            },
            {
              label: 'Open Tickets',
              value: stats.openTickets ?? 0,
              icon: Headphones,
              accent: 'text-indigo-400',
              tab: 'controls' as AdminTabKey,
            },
            {
              label: 'Pending YT Promos',
              value: stats.pendingPromos ?? 0,
              icon: Youtube,
              accent: 'text-red-400',
              tab: 'controls' as AdminTabKey,
            },
            {
              label: 'Approved Deposits',
              value: `₹${stats.totalDeposits.toFixed(0)}`,
              icon: CheckCircle2,
              accent: 'text-emerald-400',
              tab: 'finance' as AdminTabKey,
            },
            {
              label: 'Player Wallets Sum',
              value: `₹${stats.totalWalletBalance.toFixed(0)}`,
              icon: Coins,
              accent: 'text-cyan-300',
              tab: 'players' as AdminTabKey,
            },
            {
              label: 'Cancelled Matches',
              value: stats.totalMatchesCancelled ?? 0,
              icon: Ban,
              accent: 'text-slate-400',
              tab: 'matches' as AdminTabKey,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigateTab(card.tab)}
                className="text-left rounded-2xl bg-[#0c1322] border border-slate-800 hover:border-cyan-500/40 p-4 transition-colors space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                    {card.label}
                  </span>
                  <Icon className={`w-4 h-4 ${card.accent}`} />
                </div>
                <div className="text-xl font-extrabold font-mono-num text-white">{card.value}</div>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Deposits Queue */}
        <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">Pending Deposits</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('finance')}
              className="text-xs font-bold text-cyan-400 hover:underline"
            >
              Manage Finance →
            </button>
          </div>
          {pendingDeposits.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No pending deposit requests.</p>
          ) : (
            <div className="space-y-2">
              {pendingDeposits.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {d.username} · ₹{d.amount}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-num">
                      UTR: {d.utr} ({d.method})
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                    PENDING
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pending Withdrawals Queue */}
        <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">Pending Withdrawals</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('finance')}
              className="text-xs font-bold text-cyan-400 hover:underline"
            >
              Review Payouts →
            </button>
          </div>
          {pendingWithdrawals.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No pending withdrawal requests.</p>
          ) : (
            <div className="space-y-2">
              {pendingWithdrawals.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {w.username} · ₹{w.amount}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-num">
                      {w.method === 'UPI' ? w.upiId : `${w.bankAccountName} (${w.bankIfsc})`}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                    PENDING
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Matches */}
      <section className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white">Recent Matches</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('matches')}
            className="text-xs font-bold text-cyan-400 hover:underline"
          >
            All Matches →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {recentMatches.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white truncate">{m.title}</span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-cyan-300">
                  {m.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {m.mode} · {m.map} · Slots {m.filledSlots}/{m.maxSlots}
              </div>
              <div className="text-[11px] font-mono-num text-emerald-400">
                Entry ₹{m.entryFee} · Pool ₹{m.prizePool}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
