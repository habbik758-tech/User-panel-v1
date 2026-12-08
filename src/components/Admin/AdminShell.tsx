import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import {
  fetchAdminMe,
  getAdminToken,
  setAdminToken,
} from '../../services/adminApi';
import type { UserProfile } from '../../types';
import { AdminControlsTab } from './AdminControlsTab';
import { AdminDashboardTab, type AdminTabKey } from './AdminDashboardTab';
import { AdminLoginPanel } from './AdminLoginPanel';
import { AdminMatchesTab } from './AdminMatchesTab';
import { AdminPlayersTab } from './AdminPlayersTab';
import { AdminFinanceTab } from './AdminFinanceTab';

interface AdminShellProps {
  currentUser?: UserProfile | null;
  onExitToUserApp: () => void;
  onUserDataMutated?: () => void;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  currentUser,
  onExitToUserApp,
  onUserDataMutated,
}) => {
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTabKey>('dashboard');

  useEffect(() => {
    let active = true;
    const token = getAdminToken();
    if (!token) {
      setChecking(false);
      return;
    }
    fetchAdminMe()
      .then((res) => {
        if (active) setAdminUser(res.user);
      })
      .catch(() => {
        setAdminToken(null);
        if (active) setAdminUser(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep user panel synchronized whenever admin finishes or exits
  const handleExit = () => {
    onUserDataMutated?.();
    onExitToUserApp();
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-300 flex items-center justify-center text-sm">
        Verifying Administrator Session...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <AdminLoginPanel
        onAuthenticated={(user) => {
          setAdminUser(user);
        }}
        onBackToUserApp={handleExit}
      />
    );
  }

  const navItems: { id: AdminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'players', label: 'Players', icon: Users },
    { id: 'matches', label: 'Matches', icon: Gamepad2 },
    { id: 'finance', label: 'Finance', icon: Coins },
    { id: 'controls', label: 'App Controls', icon: Sliders },
  ];

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 bg-[#0c1322] border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white tracking-tight">
                ZoneX Arena Admin
              </div>
              <div className="text-[11px] text-slate-400">
                {adminUser.username} ·{' '}
                <span className="text-cyan-400 uppercase font-bold">{adminUser.role}</span>
                {currentUser && currentUser.username !== adminUser.username
                  ? ` (User App: ${currentUser.username})`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View User Panel</span>
              <span className="sm:hidden">User App</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminToken(null);
                setAdminUser(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold text-rose-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout Admin</span>
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {activeTab === 'dashboard' && <AdminDashboardTab onNavigateTab={setActiveTab} />}
        {activeTab === 'players' && <AdminPlayersTab currentAdminRole={adminUser.role} />}
        {activeTab === 'matches' && <AdminMatchesTab />}
        {activeTab === 'finance' && <AdminFinanceTab />}
        {activeTab === 'controls' && <AdminControlsTab />}
      </main>
    </div>
  );
};
