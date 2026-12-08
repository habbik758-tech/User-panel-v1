import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Headphones, Zap } from 'lucide-react';
import { SUPPORT_TELEGRAM_URL } from '../constants/assets';
import { createTemporaryAccount, loginAccount, registerAccount } from '../services/apiService';
import type { UserProfile } from '../types';
import { SkillClashEmblem } from './BrandIcons';

interface AuthScreensProps {
  initialMode?: 'login' | 'register';
  registrationsEnabled?: boolean;
  guestLoginEnabled?: boolean;
  supportEmail?: string;
  supportTelegram?: string;
  onAuthenticated: (user: UserProfile) => void | Promise<void>;
  onOpenAdmin?: () => void;
  onBack?: () => void;
}

export const AuthScreens: React.FC<AuthScreensProps> = ({
  initialMode = 'login',
  registrationsEnabled = true,
  guestLoginEnabled = true,
  supportEmail = 'contactontelegramonly@xyz.com',
  supportTelegram = SUPPORT_TELEGRAM_URL,
  onAuthenticated,
  onOpenAdmin,
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tempLoading, setTempLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [inGameName, setInGameName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedIdentifier = loginIdentifier.trim();
    if (!trimmedIdentifier || !loginPassword) {
      setError('Please enter your username, email, or mobile number and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginAccount({
        identifier: trimmedIdentifier,
        password: loginPassword,
      });
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleTemporaryLogin = async () => {
    setError(null);
    setTempLoading(true);
    try {
      const res = await createTemporaryAccount();
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create temporary ID.');
    } finally {
      setTempLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!registrationsEnabled) {
      setError('New player registrations are temporarily paused.');
      return;
    }

    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim() || 'Player';
    const cleanGameId = inGameName.trim();
    const cleanUser = (regUsername.trim() || cleanGameId.replace(/\s+/g, '')).slice(0, 40);
    const cleanDigits = mobile.replace(/\D/g, '');
    const cleanEmail = email.trim();

    if (!cleanFirst) {
      setError('Name is required.');
      return;
    }
    if (cleanGameId.length < 2) {
      setError('In-Game Name (Game ID) is required (min 2 characters).');
      return;
    }
    if (cleanUser.length < 2 || cleanUser.length > 40) {
      setError('Please enter a valid username (2–40 characters).');
      return;
    }
    if (cleanDigits && (cleanDigits.length < 7 || cleanDigits.length > 15)) {
      setError('Please enter a valid mobile number (7–15 digits) or leave it blank.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerAccount({
        firstName: cleanFirst,
        lastName: cleanLast,
        username: cleanUser,
        inGameName: cleanGameId,
        countryCode,
        mobile: cleanDigits,
        email: cleanEmail,
        referralCode: referralCode.trim(),
        password: regPassword,
      });
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6FA] dark:bg-zinc-950 flex flex-col">
      <header className="bg-[#0B0C10] text-white h-14 px-4 flex items-center justify-center relative shrink-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute left-3 min-h-[44px] min-w-[44px] flex items-center justify-center text-white/90 hover:text-white"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-base font-bold tracking-wider uppercase">
          {mode === 'login' ? 'LOGIN' : mode === 'register' ? 'REGISTER' : 'ACCOUNT RECOVERY'}
        </h1>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-5 py-7 flex flex-col">
        <div className="flex flex-col items-center gap-2 mb-6">
          <div className="w-16 h-16 rounded-full bg-black border border-zinc-800 overflow-hidden shadow-md">
            <SkillClashEmblem className="w-full h-full" />
          </div>
          <span className="font-display font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
            ZoneX Arena
          </span>
        </div>

        {error && (
          <div className="mb-5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        {mode === 'login' && (
          <div className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="Email, Username, or Mobile *"
                  className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password *"
                  className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 pr-11 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-zinc-400"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={loading || tempLoading}
                  className="w-full h-12 rounded-md bg-[#54E397] hover:bg-[#43d688] active:scale-[0.99] text-zinc-950 font-bold text-sm tracking-wide uppercase shadow-sm transition-all disabled:opacity-60"
                >
                  {loading ? 'Logging in...' : 'LOGIN'}
                </button>

                <button
                  type="button"
                  disabled={loading || tempLoading}
                  onClick={() => {
                    setError(null);
                    setMode('register');
                  }}
                  className="w-full h-12 rounded-md bg-[#7E7AF2] hover:bg-[#6d69e6] active:scale-[0.99] text-white font-bold text-sm tracking-wide uppercase shadow-sm transition-all disabled:opacity-60"
                >
                  CREATE NEW ACCOUNT
                </button>

                {guestLoginEnabled && (
                  <button
                    type="button"
                    disabled={loading || tempLoading}
                    onClick={handleTemporaryLogin}
                    className="w-full h-12 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 active:scale-[0.99] text-white font-bold text-sm tracking-wide uppercase shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Zap className="w-4 h-4 text-[#54E397]" />
                    <span>{tempLoading ? 'Creating Temp ID...' : 'CONTINUE WITH TEMPORARY ID'}</span>
                  </button>
                )}
              </div>
            </form>

            <div className="pt-1 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setShowPassword(false);
                  setMode('reset');
                }}
                className="text-sm font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white py-2"
              >
                Forgot Password? Contact Support
              </button>
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white py-2"
                >
                  Admin Console
                </button>
              )}
            </div>
          </div>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            {!registrationsEnabled && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 font-medium">
                New player registrations are temporarily paused. Existing players can still login.
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <input
                type="text"
                required
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First Name *"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last Name"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <input
                type="text"
                required
                value={inGameName}
                onChange={(e) => setInGameName(e.target.value)}
                placeholder="In-Game Name (Game ID) *"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <input
                type="text"
                required
                autoComplete="username"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="App Username *"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email *"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-end gap-3">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country Code"
                className="w-24 bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-sm font-medium text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="+91">+91 (IN)</option>
                <option value="+1">+1 (US)</option>
                <option value="+977">+977 (NP)</option>
                <option value="+880">+880 (BD)</option>
              </select>
              <input
                type="tel"
                autoComplete="tel-national"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Mobile Number (Optional)"
                className="flex-1 bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="Referral Code (Optional)"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Password (min 6 chars) *"
                className="w-full bg-transparent border-b border-slate-300 dark:border-zinc-700 py-3 pr-11 text-base text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-zinc-400"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            <div className="pt-3 space-y-3.5">
              <button
                type="submit"
                disabled={loading || !registrationsEnabled}
                className="w-full h-12 rounded-md bg-[#54E397] hover:bg-[#43d688] active:scale-[0.99] text-zinc-950 font-bold text-sm tracking-wide uppercase shadow-sm transition-all disabled:opacity-60"
              >
                {loading ? 'Creating account...' : 'CREATE ACCOUNT'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
                className="w-full h-12 rounded-md bg-[#7E7AF2] hover:bg-[#6d69e6] active:scale-[0.99] text-white font-bold text-sm tracking-wide uppercase shadow-sm transition-all"
              >
                BACK TO LOGIN
              </button>
            </div>
          </form>
        )}

        {mode === 'reset' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                <Headphones className="w-4 h-4 text-[#54E397]" />
                <span>Password Recovery via Support</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                For account security, password resets require verification. Please contact ZoneX Arena Support with your registered username and email/mobile (10AM – 10PM).
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-800/70 p-3 space-y-1.5 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-zinc-400">Support Email: </span>
                  <strong className="text-slate-900 dark:text-white">{supportEmail}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-zinc-400">Telegram: </span>
                  <a
                    href={supportTelegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    ZoneX Arena Care
                  </a>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowPassword(false);
                setMode('login');
              }}
              className="w-full h-12 rounded-md bg-[#7E7AF2] hover:bg-[#6d69e6] active:scale-[0.99] text-white font-bold text-sm uppercase tracking-wide shadow-sm transition-all"
            >
              BACK TO LOGIN
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
