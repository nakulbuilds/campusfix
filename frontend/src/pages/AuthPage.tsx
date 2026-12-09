import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Shield, UserCheck, Wrench } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../services/api';
import type { DemoAccount, UserRole } from '../types';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, demoMode, login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  const redirectForRole = (role: UserRole) => {
    const requested = searchParams.get('redirect');
    if (requested && requested.startsWith('/')) {
      return requested;
    }
    if (role === 'admin') return '/admin';
    if (role === 'staff') return '/staff';
    return '/student';
  };

  useEffect(() => {
    if (user) {
      navigate(redirectForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    api.auth
      .demoAccounts()
      .then((res) => {
        if (res.demo_mode) setDemoAccounts(res.accounts);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn =
        mode === 'login'
          ? await login(email.trim(), password)
          : await register(name.trim(), email.trim(), password);
      navigate(redirectForRole(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async (acct: DemoAccount) => {
    setError(null);
    setEmail(acct.email);
    setPassword(acct.password);
    setSubmitting(true);
    try {
      const loggedIn = await login(acct.email, acct.password);
      navigate(redirectForRole(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in to demo account.');
    } finally {
      setSubmitting(false);
    }
  };

  const roleIcon = (role: UserRole) => {
    if (role === 'admin') return <Shield className="h-4 w-4 text-[#3478F6]" />;
    if (role === 'staff') return <Wrench className="h-4 w-4 text-[#16A34A]" />;
    return <UserCheck className="h-4 w-4 text-[#14213D]" />;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <Logo />
          </Link>
          <Link
            to="/"
            className="text-sm font-medium text-slate-600 hover:text-[#14213D] transition"
          >
            ← Back to Home
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Panel */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
                {mode === 'login' ? 'Sign in to CampusFix' : 'Create your Student account'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {mode === 'login'
                  ? 'Access your Student, Administrator, or Maintenance Staff workspace.'
                  : 'Report campus issues and receive real-time resolution updates.'}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#EF4444]"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="name" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jordan Rivera"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] placeholder:text-slate-400 focus:border-[#3478F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3478F6]/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                Campus Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campusfix.edu"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] placeholder:text-slate-400 focus:border-[#3478F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3478F6]/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#14213D] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 pr-10 text-sm text-[#14213D] placeholder:text-slate-400 focus:border-[#3478F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3478F6]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <p className="rounded-xl bg-[#EAF2FF]/70 px-3.5 py-2.5 text-xs text-slate-700">
                Self-registration creates a <strong>Student</strong> account. Administrator and
                Maintenance Staff roles are provisioned server-side.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3478F6] px-4 py-3 text-sm font-semibold text-white shadow-xs hover:bg-blue-600 disabled:opacity-60 transition"
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                New to CampusFix?{' '}
                <Link to="/register" className="font-semibold text-[#3478F6] hover:underline">
                  Create a student account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-[#3478F6] hover:underline">
                  Sign in here
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Demo Mode Account Switcher */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#3478F6]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#14213D]">
                {demoMode ? 'Demo Mode Accounts' : 'Role Access Guide'}
              </h2>
              <p className="text-xs text-slate-500">
                {demoMode
                  ? 'One-click login using isolated sample data'
                  : 'Sign in with your institutional credentials'}
              </p>
            </div>
          </div>

          {demoAccounts.length > 0 ? (
            <div className="mt-4 space-y-3">
              {demoAccounts.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoSignIn(acct)}
                  className="w-full text-left rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 hover:border-[#3478F6]/50 hover:bg-[#EAF2FF]/40 transition group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                      {roleIcon(acct.role)}
                      {acct.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[#3478F6] group-hover:translate-x-0.5 transition">
                      Sign in →
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{acct.summary}</p>
                  <p className="mt-2 font-mono text-[11px] text-slate-500">
                    {acct.email} · {acct.password}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Demo Mode credentials load automatically when the backend is running without
              production Firebase credentials.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
