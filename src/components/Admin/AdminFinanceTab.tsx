import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import {
  fetchAdminDeposits,
  fetchAdminSettings,
  fetchAdminWithdrawals,
  reviewAdminDeposit,
  reviewAdminWithdrawal,
  saveAdminSettings,
} from '../../services/adminApi';
import type { DepositRequest, WithdrawalRequest } from '../../types';

export const AdminFinanceTab: React.FC = () => {
  const [subTab, setSubTab] = useState<'deposits' | 'withdrawals' | 'gateway'>('deposits');
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Pending' | 'Approved' | 'Rejected'>('ALL');
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  // Payment settings form
  const [merchantUpiId, setMerchantUpiId] = useState('');
  const [upiLabel, setUpiLabel] = useState('');
  const [customQrUrl, setCustomQrUrl] = useState('');
  const [upiInstructions, setUpiInstructions] = useState('');
  const [minAddCoins, setMinAddCoins] = useState('10');
  const [maxAddCoins, setMaxAddCoins] = useState('10000');
  const [coinsPerRupee, setCoinsPerRupee] = useState('1');
  const [coinPackagesText, setCoinPackagesText] = useState('10,20,50,100,200,500,1000');
  const [minWithdrawal, setMinWithdrawal] = useState('20');
  const [maxWithdrawal, setMaxWithdrawal] = useState('50000');
  const [testMode, setTestMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depRes, wdRes, setRes] = await Promise.all([
        fetchAdminDeposits(),
        fetchAdminWithdrawals(),
        fetchAdminSettings(),
      ]);
      setDeposits(depRes.deposits);
      setWithdrawals(wdRes.withdrawals);
      const s = setRes.settings;
      setMerchantUpiId(s.merchantUpiId || '');
      setUpiLabel(s.upiLabel || '');
      setCustomQrUrl(s.customQrUrl || '');
      setUpiInstructions(s.upiInstructions || '');
      setMinAddCoins(String(s.minAddCoins ?? 10));
      setMaxAddCoins(String(s.maxAddCoins ?? 10000));
      setCoinsPerRupee(String(s.coinsPerRupee ?? 1));
      setCoinPackagesText((s.coinPackages || [10, 20, 50, 100, 200, 500, 1000]).join(','));
      setMinWithdrawal(String(s.minWithdrawal ?? 20));
      setMaxWithdrawal(String(s.maxWithdrawal ?? 50000));
      setTestMode(Boolean(s.testMode));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load finance data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDepositAction = async (id: string, action: 'approve' | 'reject') => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await reviewAdminDeposit(id, action, noteById[id]?.trim() || undefined);
      setDeposits((prev) => prev.map((d) => (d.id === res.deposit.id ? res.deposit : d)));
      setNotice(`Deposit ${res.deposit.utr} ${action === 'approve' ? 'approved & credited' : 'rejected'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deposit review failed');
    } finally {
      setSaving(false);
    }
  };

  const handleWithdrawalAction = async (id: string, action: 'approve' | 'reject') => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await reviewAdminWithdrawal(id, action, noteById[id]?.trim() || undefined);
      setWithdrawals((prev) => prev.map((w) => (w.id === res.withdrawal.id ? res.withdrawal : w)));
      setNotice(
        `Withdrawal ₹${res.withdrawal.amount} ${action === 'approve' ? 'approved' : 'rejected & refunded'}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Withdrawal review failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const parsedPackages = coinPackagesText
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      await saveAdminSettings({
        merchantUpiId: merchantUpiId.trim(),
        upiLabel: upiLabel.trim(),
        customQrUrl: customQrUrl.trim(),
        upiInstructions: upiInstructions.trim(),
        minAddCoins: Number(minAddCoins),
        maxAddCoins: Number(maxAddCoins),
        coinsPerRupee: Number(coinsPerRupee),
        coinPackages: parsedPackages.length > 0 ? parsedPackages : [10, 20, 50, 100, 200, 500, 1000],
        minWithdrawal: Number(minWithdrawal),
        maxWithdrawal: Number(maxWithdrawal),
        testMode,
      });
      setNotice('Payment gateway & UPI settings updated across User Panel.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save payment settings');
    } finally {
      setSaving(false);
    }
  };

  const filteredDeposits = deposits.filter((d) => statusFilter === 'ALL' || d.status === statusFilter);
  const filteredWithdrawals = withdrawals.filter(
    (w) => statusFilter === 'ALL' || w.status === statusFilter,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Finance, Deposits &amp; Withdrawals</h2>
          <p className="text-xs text-slate-400">
            Verify UTRs, approve/reject deposits &amp; withdrawals, and configure UPI gateway limits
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

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 bg-[#0c1322] border border-slate-800 p-1 rounded-xl">
          {[
            { id: 'deposits', label: `Deposits (${deposits.filter((d) => d.status === 'Pending').length} pending)` },
            { id: 'withdrawals', label: `Withdrawals (${withdrawals.filter((w) => w.status === 'Pending').length} pending)` },
            { id: 'gateway', label: 'Payment & UPI Settings' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'deposits' | 'withdrawals' | 'gateway')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                subTab === t.id ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab !== 'gateway' && (
          <div className="flex gap-1 bg-[#0c1322] border border-slate-800 p-1 rounded-xl">
            {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  statusFilter === st
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Deposits */}
      {subTab === 'deposits' && (
        <div className="space-y-3">
          {filteredDeposits.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No deposit requests in this view.
            </div>
          ) : (
            filteredDeposits.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 text-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-white">{d.username}</span>
                      <span className="font-mono-num text-emerald-400 font-bold">
                        ₹{d.amount} ({d.coins} Coins)
                      </span>
                      {d.testMode && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          TEST MODE (NO REAL CREDIT)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                      UTR: <strong className="text-cyan-300">{d.utr}</strong> · Method: {d.method} ·{' '}
                      {new Date(d.createdAt).toLocaleString()}
                    </div>
                    {d.screenshotUrl && (
                      <a
                        href={d.screenshotUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline mt-1"
                      >
                        <ExternalLink className="w-3 h-3" /> View Uploaded Proof
                      </a>
                    )}
                    {d.adminNote && (
                      <div className="text-[11px] text-slate-300 mt-1">Admin Note: {d.adminNote}</div>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                      d.status === 'Approved'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : d.status === 'Rejected'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>

                {d.status === 'Pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="text"
                      value={noteById[d.id] || ''}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder="Optional UTR / verification note..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDepositAction(d.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve &amp; Credit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDepositAction(d.id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-extrabold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Withdrawals */}
      {subTab === 'withdrawals' && (
        <div className="space-y-3">
          {filteredWithdrawals.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No withdrawal requests in this view.
            </div>
          ) : (
            filteredWithdrawals.map((w) => (
              <div
                key={w.id}
                className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 text-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-white">{w.username}</span>
                      <span className="font-mono-num text-cyan-300 font-bold">
                        ₹{w.amount} · {w.method}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 font-mono-num mt-0.5">
                      {w.method === 'UPI'
                        ? `UPI ID: ${w.upiId}`
                        : `Bank: ${w.bankAccountName} · Acct ${w.bankAccountNumber} · IFSC ${w.bankIfsc}`}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {new Date(w.createdAt).toLocaleString()}
                    </div>
                    {w.adminNote && (
                      <div className="text-[11px] text-slate-300 mt-1">Admin Note: {w.adminNote}</div>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                      w.status === 'Approved'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : w.status === 'Rejected'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {w.status}
                    {w.refunded ? ' · Refunded' : ''}
                  </span>
                </div>

                {w.status === 'Pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="text"
                      value={noteById[w.id] || ''}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [w.id]: e.target.value }))}
                      placeholder="Optional payout / rejection note..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleWithdrawalAction(w.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve Paid
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleWithdrawalAction(w.id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-extrabold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject &amp; Refund
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Payment Gateway & UPI Settings */}
      {subTab === 'gateway' && (
        <form
          onSubmit={handleSaveGateway}
          className="rounded-2xl bg-[#0c1322] border border-slate-800 p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Merchant UPI ID</label>
              <input
                type="text"
                required
                value={merchantUpiId}
                onChange={(e) => setMerchantUpiId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">UPI Display Label</label>
              <input
                type="text"
                required
                value={upiLabel}
                onChange={(e) => setUpiLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 mb-1">Custom QR Image URL (optional)</label>
              <input
                type="text"
                value={customQrUrl}
                onChange={(e) => setCustomQrUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 mb-1">UPI Instructions</label>
              <textarea
                rows={2}
                value={upiInstructions}
                onChange={(e) => setUpiInstructions(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Min Add Coins (₹)</label>
              <input
                type="number"
                min={1}
                value={minAddCoins}
                onChange={(e) => setMinAddCoins(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Max Add Coins (₹)</label>
              <input
                type="number"
                min={1}
                value={maxAddCoins}
                onChange={(e) => setMaxAddCoins(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Coins / ₹1</label>
              <input
                type="number"
                min={0.1}
                step="0.1"
                value={coinsPerRupee}
                onChange={(e) => setCoinsPerRupee(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Min Withdrawal (₹)</label>
              <input
                type="number"
                min={1}
                value={minWithdrawal}
                onChange={(e) => setMinWithdrawal(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Max Withdrawal (₹)</label>
              <input
                type="number"
                min={1}
                value={maxWithdrawal}
                onChange={(e) => setMaxWithdrawal(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Quick Coin Packages (comma-separated)</label>
            <input
              type="text"
              value={coinPackagesText}
              onChange={(e) => setCoinPackagesText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
            />
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer text-amber-300 font-semibold">
            <input
              type="checkbox"
              checked={testMode}
              onChange={(e) => setTestMode(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Enable Payment Test Mode (new deposits cannot credit real balances)</span>
          </label>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Payment Settings'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
