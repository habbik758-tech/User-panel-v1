import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  cancelAdminMatch,
  createAdminMatch,
  deleteAdminMatch,
  fetchAdminMatches,
  submitAdminMatchResults,
  updateAdminMatch,
} from '../../services/adminApi';
import type {
  MatchResultRow,
  MatchStatus,
  TournamentCategory,
  TournamentMatch,
} from '../../types';

export const AdminMatchesTab: React.FC = () => {
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [categories, setCategories] = useState<TournamentCategory[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'REGULAR' | 'PRIVATE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatchStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<TournamentMatch | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState('BATTLE ROYALE');
  const [map, setMap] = useState('BERMUDA');
  const [teamType, setTeamType] = useState<'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4'>('Solo');
  const [entryFee, setEntryFee] = useState('10');
  const [prizePool, setPrizePool] = useState('400');
  const [perKill, setPerKill] = useState('5');
  const [rank1Prize, setRank1Prize] = useState('200');
  const [rank2Prize, setRank2Prize] = useState('100');
  const [rank3Prize, setRank3Prize] = useState('50');
  const [maxSlots, setMaxSlots] = useState('48');
  const [startTime, setStartTime] = useState('Today · 8:00 PM');
  const [startsAt, setStartsAt] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [status, setStatus] = useState<MatchStatus>('UPCOMING');
  const [isPrivate, setIsPrivate] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [saving, setSaving] = useState(false);

  // Participants modal
  const [rosterMatch, setRosterMatch] = useState<TournamentMatch | null>(null);

  // Cancel modal
  const [cancelMatchTarget, setCancelMatchTarget] = useState<TournamentMatch | null>(null);
  const [cancelReason, setCancelReason] = useState('Tournament cancelled by administrator');

  // Results modal
  const [resultsMatch, setResultsMatch] = useState<TournamentMatch | null>(null);
  const [resultRows, setResultRows] = useState<MatchResultRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminMatches();
      setMatches(res.matches);
      setCategories(res.categories);
      if (!categoryId && res.categories.length > 0) {
        setCategoryId(res.categories[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load matches');
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreateModal = () => {
    setEditingMatch(null);
    setCategoryId(categories[0]?.id || 'cat_br_survival');
    setTitle('');
    setMode('BATTLE ROYALE');
    setMap('BERMUDA');
    setTeamType('Solo');
    setEntryFee('10');
    setPrizePool('400');
    setPerKill('5');
    setRank1Prize('200');
    setRank2Prize('100');
    setRank3Prize('50');
    setMaxSlots('48');
    setStartTime('Today · 8:00 PM');
    setStartsAt(new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString());
    setRoomId('');
    setRoomPassword('');
    setStatus('UPCOMING');
    setIsPrivate(false);
    setInviteCode('');
    setFormOpen(true);
  };

  const openEditModal = (m: TournamentMatch) => {
    setEditingMatch(m);
    setCategoryId(m.categoryId);
    setTitle(m.title);
    setMode(m.mode);
    setMap(m.map);
    setTeamType(m.teamType);
    setEntryFee(String(m.entryFee));
    setPrizePool(String(m.prizePool));
    setPerKill(String(m.perKill));
    setRank1Prize(String(m.rank1Prize ?? 0));
    setRank2Prize(String(m.rank2Prize ?? 0));
    setRank3Prize(String(m.rank3Prize ?? 0));
    setMaxSlots(String(m.maxSlots));
    setStartTime(m.startTime);
    setStartsAt(m.startsAt || '');
    setRoomId(m.roomId || '');
    setRoomPassword(m.roomPassword || '');
    setStatus(m.status);
    setIsPrivate(Boolean(m.isPrivate));
    setInviteCode(m.inviteCode || '');
    setFormOpen(true);
  };

  const handleSaveMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload: Partial<TournamentMatch> = {
        categoryId,
        title: title.trim(),
        mode: mode.trim(),
        map: map.trim(),
        teamType,
        entryFee: Number(entryFee),
        prizePool: Number(prizePool),
        perKill: Number(perKill),
        rank1Prize: Number(rank1Prize),
        rank2Prize: Number(rank2Prize),
        rank3Prize: Number(rank3Prize),
        maxSlots: Number(maxSlots),
        startTime: startTime.trim(),
        startsAt: startsAt.trim() || undefined,
        roomId: roomId.trim(),
        roomPassword: roomPassword.trim(),
        status,
        isPrivate,
        inviteCode: isPrivate ? inviteCode.trim().toUpperCase() || undefined : undefined,
      };
      if (editingMatch) {
        const res = await updateAdminMatch(editingMatch.id, payload);
        setMatches((prev) => prev.map((m) => (m.id === res.match.id ? res.match : m)));
        setNotice(`Match "${res.match.title}" updated.`);
      } else {
        const res = await createAdminMatch(payload);
        setMatches((prev) => [res.match, ...prev]);
        setNotice(`Match "${res.match.title}" created.`);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save match');
    } finally {
      setSaving(false);
    }
  };

  const openResultsModal = (m: TournamentMatch) => {
    setResultsMatch(m);
    if (m.results && m.results.length > 0) {
      setResultRows(m.results);
    } else if (m.joinedUsers && m.joinedUsers.length > 0) {
      setResultRows(
        m.joinedUsers.map((j, idx) => ({
          rank: idx + 1,
          playerName: j.inGameName || j.username,
          userId: j.userId,
          kills: 0,
          winning: idx === 0 ? m.rank1Prize || 0 : idx === 1 ? m.rank2Prize || 0 : 0,
          prizeStatus: 'Pending',
        })),
      );
    } else {
      setResultRows([{ rank: 1, playerName: '', kills: 0, winning: 0, prizeStatus: 'Pending' }]);
    }
  };

  const handlePublishResults = async (publish: boolean) => {
    if (!resultsMatch) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const cleaned = resultRows.filter((r) => r.playerName.trim());
      const res = await submitAdminMatchResults(resultsMatch.id, cleaned, publish);
      setMatches((prev) => prev.map((m) => (m.id === res.match.id ? res.match : m)));
      setNotice(
        publish
          ? `Results published & prizes credited for "${res.match.title}".`
          : `Draft results saved for "${res.match.title}".`,
      );
      setResultsMatch(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit results');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelMatchTarget) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await cancelAdminMatch(cancelMatchTarget.id, cancelReason);
      setMatches((prev) => prev.map((m) => (m.id === res.match.id ? res.match : m)));
      setNotice(
        `Match "${res.match.title}" cancelled. Refunded ${res.refundedPlayers} participant(s).`,
      );
      setCancelMatchTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel match');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: TournamentMatch) => {
    setError(null);
    setNotice(null);
    try {
      await deleteAdminMatch(m.id);
      setMatches((prev) => prev.filter((item) => item.id !== m.id));
      setNotice(`Deleted match "${m.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete match');
    }
  };

  const filteredMatches = matches.filter((m) => {
    if (typeFilter === 'REGULAR' && m.isPrivate) return false;
    if (typeFilter === 'PRIVATE' && !m.isPrivate) return false;
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Matches &amp; Private Contests</h2>
          <p className="text-xs text-slate-400">
            Create/edit matches, manage rooms, inspect participants, cancel + auto-refund, or publish prizes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
          >
            <Plus className="w-4 h-4" />
            <span>Create Match</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1 bg-[#0c1322] border border-slate-800 p-1 rounded-xl">
          {(['ALL', 'REGULAR', 'PRIVATE'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                typeFilter === t ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t === 'ALL' ? 'All Matches' : t === 'REGULAR' ? 'Regular' : 'Private Contests'}
            </button>
          ))}
        </div>

        <div className="flex gap-1 bg-[#0c1322] border border-slate-800 p-1 rounded-xl overflow-x-auto">
          {(['ALL', 'UPCOMING', 'ONGOING', 'RESULTS', 'CANCELLED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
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
      {notice && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Matches Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {filteredMatches.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl bg-[#0c1322] border border-slate-800 p-4 space-y-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-extrabold text-sm text-white truncate">{m.title}</span>
                  {m.isPrivate && (
                    <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                      PRIVATE {m.inviteCode ? `· ${m.inviteCode}` : ''}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {m.mode} · {m.map} · {m.teamType} · {m.startTime}
                </div>
                {m.hostUsername && (
                  <div className="text-[11px] text-cyan-300">Host: {m.hostUsername}</div>
                )}
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                  m.status === 'CANCELLED'
                    ? 'bg-rose-500/20 text-rose-300'
                    : m.status === 'RESULTS'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : m.status === 'ONGOING'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-cyan-500/20 text-cyan-300'
                }`}
              >
                {m.status}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-950/70 p-2.5 text-center font-mono-num">
              <div>
                <div className="text-[10px] text-slate-500">Entry</div>
                <div className="font-bold text-white">₹{m.entryFee}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Pool</div>
                <div className="font-bold text-emerald-400">₹{m.prizePool}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Slots</div>
                <div className="font-bold text-cyan-300">
                  {m.filledSlots}/{m.maxSlots}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Room</div>
                <div className="font-bold text-amber-300 truncate">{m.roomId || 'Unset'}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => openEditModal(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit / Room
              </button>
              <button
                type="button"
                onClick={() => setRosterMatch(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold"
              >
                <Users className="w-3.5 h-3.5" /> Players ({m.joinedUsers?.length ?? m.filledSlots})
              </button>
              {m.status !== 'CANCELLED' && (
                <>
                  <button
                    type="button"
                    onClick={() => openResultsModal(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold"
                  >
                    <Trophy className="w-3.5 h-3.5" /> Results
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelMatchTarget(m);
                      setCancelReason('Tournament cancelled by administrator');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold"
                  >
                    <Ban className="w-3.5 h-3.5" /> Cancel &amp; Refund
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void handleDelete(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Match Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-2xl bg-[#0c1322] border border-slate-700 rounded-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                {editingMatch ? `Edit Match: ${editingMatch.title}` : 'Create New Match'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMatch} className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Free Fire Solo Clash #14"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Mode</label>
                  <input
                    type="text"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Map</label>
                  <input
                    type="text"
                    value={map}
                    onChange={(e) => setMap(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Team Type</label>
                  <select
                    value={teamType}
                    onChange={(e) =>
                      setTeamType(
                        e.target.value as 'Solo' | 'Duo' | 'Squad' | '1v1' | '2v2' | '4v4',
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  >
                    {['Solo', 'Duo', 'Squad', '1v1', '2v2', '4v4'].map((tt) => (
                      <option key={tt} value={tt}>
                        {tt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MatchStatus)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  >
                    {['UPCOMING', 'ONGOING', 'RESULTS', 'CANCELLED'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Entry Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={entryFee}
                    onChange={(e) => setEntryFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Prize Pool (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={prizePool}
                    onChange={(e) => setPrizePool(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Per Kill (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={perKill}
                    onChange={(e) => setPerKill(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Max Slots</label>
                  <input
                    type="number"
                    min={2}
                    value={maxSlots}
                    onChange={(e) => setMaxSlots(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-400 mb-1">Rank #1 Prize</label>
                  <input
                    type="number"
                    min={0}
                    value={rank1Prize}
                    onChange={(e) => setRank1Prize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Rank #2 Prize</label>
                  <input
                    type="number"
                    min={0}
                    value={rank2Prize}
                    onChange={(e) => setRank2Prize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Rank #3 Prize</label>
                  <input
                    type="number"
                    min={0}
                    value={rank3Prize}
                    onChange={(e) => setRank3Prize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Display Start Time</label>
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">ISO startsAt (for room reveal)</label>
                  <input
                    type="text"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Room ID</label>
                  <input
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="e.g. 99482104"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Room Password</label>
                  <input
                    type="text"
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="e.g. ZNX88"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Private Custom Contest</span>
                </label>
                {isPrivate && (
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Invite Code (e.g. ZNX123)"
                    className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono-num uppercase"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase"
                >
                  {saving ? 'Saving...' : editingMatch ? 'Save Changes' : 'Create Match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Participants Modal */}
      {rosterMatch && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-lg bg-[#0c1322] border border-slate-700 rounded-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                Joined Players · {rosterMatch.title}
              </h3>
              <button
                type="button"
                onClick={() => setRosterMatch(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2 text-xs">
              {(!rosterMatch.joinedUsers || rosterMatch.joinedUsers.length === 0) ? (
                <p className="text-slate-400 py-6 text-center">No players have joined yet.</p>
              ) : (
                rosterMatch.joinedUsers.map((j, idx) => (
                  <div
                    key={`${j.userId}-${idx}`}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-white">
                        Slot #{j.position || idx + 1} · {j.inGameName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        User: {j.username} · Game UID: <span className="font-mono-num">{j.uid}</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {new Date(j.joinedAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel & Refund Modal */}
      {cancelMatchTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <form
            onSubmit={handleCancelMatch}
            className="w-full max-w-md bg-[#0c1322] border border-slate-700 rounded-2xl p-5 space-y-4 text-xs"
          >
            <h3 className="text-base font-extrabold text-white">
              Cancel Match &amp; Auto-Refund?
            </h3>
            <p className="text-slate-300">
              Cancelling <strong>{cancelMatchTarget.title}</strong> will refund the ₹
              {cancelMatchTarget.entryFee} entry fee to all{' '}
              {cancelMatchTarget.joinedUsers?.length || 0} joined player(s).
            </p>
            <input
              type="text"
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Cancellation reason shown in My Matches..."
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelMatchTarget(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 font-bold"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-extrabold uppercase"
              >
                {saving ? 'Refunding...' : 'Confirm Cancel & Refund'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Publish Match Results Modal */}
      {resultsMatch && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-2xl bg-[#0c1322] border border-slate-700 rounded-2xl max-h-[90vh] flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  Match Results &amp; Payouts · {resultsMatch.title}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Already credited prizes are guarded against double-payout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResultsMatch(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-2">
              {resultRows.map((row, idx) => (
                <div
                  key={`${row.userId || idx}`}
                  className="grid grid-cols-12 gap-2 items-center bg-slate-950 p-2 rounded-xl border border-slate-800"
                >
                  <input
                    type="number"
                    min={1}
                    value={row.rank}
                    onChange={(e) =>
                      setResultRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, rank: Number(e.target.value) } : r)),
                      )
                    }
                    className="col-span-2 px-2 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                    title="Rank"
                  />
                  <input
                    type="text"
                    value={row.playerName}
                    onChange={(e) =>
                      setResultRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, playerName: e.target.value } : r)),
                      )
                    }
                    placeholder="Player IGN"
                    className="col-span-4 px-2 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    value={row.kills}
                    onChange={(e) =>
                      setResultRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, kills: Number(e.target.value) } : r)),
                      )
                    }
                    placeholder="Kills"
                    className="col-span-2 px-2 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-white font-mono-num"
                    title="Kills"
                  />
                  <input
                    type="number"
                    min={0}
                    value={row.winning}
                    onChange={(e) =>
                      setResultRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, winning: Number(e.target.value) } : r,
                        ),
                      )
                    }
                    placeholder="Prize ₹"
                    className="col-span-3 px-2 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-emerald-400 font-mono-num"
                    title="Prize Amount"
                  />
                  <button
                    type="button"
                    onClick={() => setResultRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-400 hover:text-rose-300 flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setResultRows((prev) => [
                    ...prev,
                    {
                      rank: prev.length + 1,
                      playerName: '',
                      kills: 0,
                      winning: 0,
                      prizeStatus: 'Pending',
                    },
                  ])
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-cyan-300 font-bold"
              >
                + Add Result Row
              </button>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePublishResults(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePublishResults(true)}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold uppercase"
              >
                {saving ? 'Publishing...' : 'Publish & Credit Prizes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
