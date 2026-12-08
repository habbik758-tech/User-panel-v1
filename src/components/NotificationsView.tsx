import React from 'react';
import { ArrowLeft, Bell, CheckCheck, Megaphone } from 'lucide-react';
import type { AnnouncementItem, AppNotification } from '../types';

interface NotificationsViewProps {
  onBack: () => void;
  notifications?: AppNotification[];
  announcements?: AnnouncementItem[];
  onOpenAnnouncements?: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  onBack,
  notifications = [],
  announcements = [],
  onOpenAnnouncements,
}) => {
  return (
    <div className="min-h-screen bg-[#F5F6FA] dark:bg-zinc-950 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0B0C10] text-white">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-white"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold">Notifications</h1>
          </div>

          {notifications.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
              <CheckCheck className="w-3.5 h-3.5" />
              All caught up
            </span>
          )}
        </div>
      </header>

      <main className="w-full max-w-3xl mx-auto px-3.5 py-4 space-y-4 pb-12">
        {notifications.length > 0 ? (
          <section className="space-y-2.5">
            {notifications.map((n, index) => (
              <div
                key={n.id}
                className="bg-white dark:bg-zinc-900 rounded-xl p-4 shadow-xs border border-slate-200/70 dark:border-zinc-800 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                      {n.title}
                    </h2>
                    <span className="text-[11px] font-mono-num text-slate-400 dark:text-zinc-500 shrink-0">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                    {n.body}
                  </p>
                  {index === 0 && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase tracking-wide">
                      Latest Alert
                    </span>
                  )}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <section className="bg-white dark:bg-zinc-900 rounded-2xl p-8 text-center border border-slate-200/70 dark:border-zinc-800 shadow-xs space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 flex items-center justify-center mx-auto">
              <Bell className="w-6 h-6" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">No Notifications Yet</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-xs mx-auto">
              Match room alerts, wallet updates, and important ZoneX Arena notifications will appear here.
            </p>
          </section>
        )}

        {announcements.length > 0 && onOpenAnnouncements && (
          <button
            type="button"
            onClick={onOpenAnnouncements}
            className="w-full bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800/70 rounded-xl p-3.5 border border-slate-200/70 dark:border-zinc-800 shadow-xs flex items-center justify-between gap-3 text-left transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Announcements &amp; Official Rules
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  {announcements[0]?.title}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
              View
            </span>
          </button>
        )}
      </main>
    </div>
  );
};
