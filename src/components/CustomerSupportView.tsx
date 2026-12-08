import React, { useState } from 'react';
import { ArrowLeft, Check, Mail, MessageSquarePlus, Send } from 'lucide-react';
import { SUPPORT_TELEGRAM_URL } from '../constants/assets';
import type { SupportTicket } from '../types';

interface CustomerSupportViewProps {
  onBack: () => void;
  supportEmail?: string;
  supportTelegram?: string;
  supportAddress?: string;
  supportHours?: string;
  tickets?: SupportTicket[];
  onSubmitTicket?: (subject: string, message: string) => Promise<void>;
}

export const CustomerSupportView: React.FC<CustomerSupportViewProps> = ({
  onBack,
  supportEmail = 'contactontelegramonly@xyz.com',
  supportTelegram = SUPPORT_TELEGRAM_URL,
  supportAddress = 'REPLY TIME ONLY 10AM - 10PM FIX !! ⚡ · INDIAN ESPORTS COMMUNITY',
  supportHours = "10AM - 10PM • SO DON'T SPAM MESSAGE JUST WAIT FOR OUR REPLY ⚡",
  tickets = [],
  onSubmitTicket,
}) => {
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketFeedback, setTicketFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedNotice(`${label} copied: ${value}`);
    setTimeout(() => setCopiedNotice(null), 2200);
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitTicket) return;
    setTicketFeedback(null);
    setSubmitting(true);
    try {
      await onSubmitTicket(subject, message);
      setSubject('');
      setMessage('');
      setTicketFeedback({ type: 'ok', text: 'Support ticket submitted! Admin will reply soon.' });
    } catch (err) {
      setTicketFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit support ticket.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 flex flex-col pb-10">
      {/* Black Top Header */}
      <header className="sticky top-0 z-30 bg-[#0B0C10] text-white">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">Customer Support</h1>
        </div>
      </header>

      <main className="w-full max-w-3xl mx-auto px-5 py-3 space-y-6">
        <div className="divide-y divide-slate-200 dark:divide-zinc-800 text-[15px] text-slate-900 dark:text-zinc-100">
          <div className="py-4">
            <span className="font-medium">Address : </span>
            <span>{supportAddress}</span>
          </div>

          <div className="py-4 flex items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <span className="font-medium">Email :</span>
              <span>{supportEmail}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('Email', supportEmail)}
              aria-label="Copy support email"
              className="w-8 h-6 rounded-sm bg-[#62E699] hover:bg-[#4cd986] text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Mail className="w-4 h-4" />
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <span className="font-medium">Telegram : </span>
              <a
                href={supportTelegram}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                ZoneX Arena Care
              </a>
            </div>
            <a
              href={supportTelegram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open ZoneX Arena Care on Telegram"
              className="w-7 h-7 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Send className="w-3.5 h-3.5 -ml-0.5" />
            </a>
          </div>

          <div className="py-4">
            <span className="font-medium">Street :</span>
            <span>INDIAN ESPORTS COMMUNITY ⚡</span>
          </div>

          <div className="py-4 leading-snug">
            <span className="font-medium">Time : </span>
            <span>{supportHours}</span>
          </div>
        </div>

        {copiedNotice && (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Check className="w-3.5 h-3.5" />
            <span>{copiedNotice}</span>
          </div>
        )}

        {onSubmitTicket && (
          <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 p-4 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
              <MessageSquarePlus className="w-4 h-4 text-emerald-500" />
              <span>Raise a Support Ticket</span>
            </div>
            <form onSubmit={handleTicketSubmit} className="space-y-3">
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g. Deposit UTR inquiry, Match result issue)"
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <textarea
                required
                minLength={5}
                maxLength={1500}
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue with Match ID or UTR if applicable..."
                className="w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              {ticketFeedback && (
                <div
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                    ticketFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {ticketFeedback.text}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-5 h-10 rounded-xl bg-[#54E397] hover:bg-[#43d688] text-zinc-950 font-bold text-xs uppercase tracking-wide disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </form>

            {tickets.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  My Tickets ({tickets.length})
                </h2>
                <div className="space-y-2">
                  {tickets.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {t.subject}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            t.status === 'Resolved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">{t.message}</p>
                      {t.adminReply && (
                        <div className="mt-1 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 px-2.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                          <strong>Admin Reply:</strong> {t.adminReply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
