import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isFirebaseClientConfigured } from '../../lib/firebaseClient';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

const STRONG_PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number (0-9)', test: (p: string) => /\d/.test(p) },
];

export const AuthView: React.FC = () => {
  const {
    needsSuperAdminSetup,
    setupSuperAdmin,
    signIn,
    signInWithGoogle,
    signUp,
    requestPasswordReset,
    completePasswordReset,
    isPasswordRecovery,
  } = useApp();

  const [mode, setMode] = useState<AuthMode>(isPasswordRecovery ? 'reset' : 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address for Manvi.');
      return;
    }

    const failedRule = STRONG_PASSWORD_RULES.find((r) => !r.test(password));
    if (failedRule) {
      setError(`Password requirement not met: ${failedRule.label}.`);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await setupSuperAdmin({
      email: email.trim(),
      password,
      confirmPassword,
      full_name: 'Manvi',
      username: 'manvi_admin',
    });
    setLoading(false);
    if (res.error) setError(res.error);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Please enter your email or username and password.');
        return;
      }
      setLoading(true);
      const res = await signIn(email.trim(), password);
      setLoading(false);
      if (res.error) setError(res.error);
    } else if (mode === 'signup') {
      if (!fullName.trim() || !email.trim() || password.length < 8) {
        setError('Enter your full name, invited email, and a password of at least 8 characters.');
        return;
      }
      setLoading(true);
      const res = await signUp(fullName.trim(), email.trim(), password);
      setLoading(false);
      if (res.error) setError(res.error);
      if (res.message) setInfo(res.message);
    } else if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Please enter your account email address.');
        return;
      }
      setLoading(true);
      const res = await requestPasswordReset(email.trim());
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else if (res.resetTokenPreview) {
        setResetToken(res.resetTokenPreview);
        setMode('reset');
        setInfo('Password reset token issued. Enter your new password below.');
      } else {
        setInfo('Password reset instructions generated. Enter your token on the reset screen.');
        setMode('reset');
      }
    } else if (mode === 'reset') {
      if (password.length < 8 || password !== confirmPassword) {
        setError('Passwords must match and be at least 8 characters.');
        return;
      }
      setLoading(true);
      const res = await completePasswordReset(password, resetToken.trim());
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else {
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        setInfo('Password updated. Sign in with your new password.');
      }
    }
  };

  if (needsSuperAdminSetup) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] flex flex-col lg:flex-row">
        <div className="lg:w-[46%] bg-[#FFFDF7] border-b lg:border-b-0 lg:border-r border-[#D8CCBB] p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#49372F] text-[#FFFDF7] flex items-center justify-center font-semibold text-sm tracking-tight">
                P
              </div>
              <span className="text-base font-semibold tracking-[0.14em] text-[#302720]">
                PLANNER
              </span>
            </div>

            <div className="mt-14 max-w-md">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#806451] mb-3">
                Initial Workspace Setup
              </p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#302720] tracking-tight leading-[1.18]">
                Configure Manvi&apos;s Super Admin account.
              </h1>
              <p className="mt-4 text-sm text-[#81766B] leading-relaxed">
                Complete this one-time setup to activate PLANNER with full Super Admin permissions,
                Firebase Authentication, and MongoDB workspace isolation.
              </p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
            <div className="bg-[#F5F0E6] border border-[#D8CCBB] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#81766B]">
                Single Admin Lock
              </p>
              <p className="text-sm font-medium text-[#302720] mt-1">
                Setup permanently locks once Manvi creates her account
              </p>
            </div>
            <div className="bg-[#F5F0E6] border border-[#D8CCBB] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#81766B]">
                Auth Storage
              </p>
              <p className="text-sm font-medium text-[#302720] mt-1">
                Secured via Firebase Authentication &amp; bcrypt
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md sf-card p-8 sm:p-10">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAE1D2] text-[#49372F] text-[11px] font-medium mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Super Admin Account Setup</span>
              </div>
              <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">
                Welcome, Manvi
              </h2>
              <p className="text-sm text-[#81766B] mt-1">
                Enter your email address and create a strong password to launch your dashboard.
              </p>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#F5F0E6] border border-[#D8CCBB] text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#81766B]">Name</p>
                <p className="font-semibold text-[#302720] mt-0.5">Manvi</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#81766B]">Username</p>
                <p className="font-semibold text-[#302720] mt-0.5">manvi_admin</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#81766B]">Role</p>
                <p className="font-semibold text-[#302720] mt-0.5">Super Admin</p>
              </div>
            </div>

            {error && (
              <div className="mb-5 px-3.5 py-2.5 rounded-lg bg-[#F5E4E1] border border-[#DFBFB9] text-xs text-[#9E4738]">
                {error}
              </div>
            )}

            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1.5">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="manvi@youragency.com"
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {STRONG_PASSWORD_RULES.map((rule) => {
                    const passed = rule.test(password);
                    return (
                      <div
                        key={rule.label}
                        className={`flex items-center gap-1.5 text-[11px] ${
                          passed ? 'text-[#465740] font-medium' : 'text-[#81766B]'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3 h-3 shrink-0 ${
                            passed ? 'text-[#82947B]' : 'text-[#D8CCBB]'
                          }`}
                        />
                        <span>{rule.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1.5">
                  Confirm Password *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
                {confirmPassword.length > 0 && confirmPassword !== password && (
                  <p className="text-[11px] text-[#9E4738] mt-1">Passwords do not match.</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="sf-btn-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  'Creating Super Admin Account...'
                ) : (
                  <>
                    <span>Create Super Admin Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 pt-4 border-t border-[#D8CCBB] text-[11px] text-[#81766B] text-center">
              After setup completes, this screen will not appear again and only Manvi can create
              additional team or client accounts.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F0E6] flex flex-col lg:flex-row">
      {/* Left SaaS platform overview */}
      <div className="lg:w-[46%] bg-[#FFFDF7] border-b lg:border-b-0 lg:border-r border-[#D8CCBB] p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#49372F] text-white flex items-center justify-center font-semibold text-sm tracking-tight">
              P
            </div>
            <span className="text-base font-semibold tracking-[0.14em] text-[#302720]">
              PLANNER
            </span>
          </div>

          <div className="mt-14 max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#302720] mb-3">
              Multi-Company Social Platform
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#302720] tracking-tight leading-[1.18]">
              Centralized social media management for modern agencies.
            </h1>
            <p className="mt-4 text-sm text-[#81766B] leading-relaxed">
              Orchestrate client calendars, multi-platform publishing, media libraries, campaigns,
              approvals, and executive reporting from one workspace.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 max-w-md">
          <div className="bg-[#F5F0E6] border border-[#D8CCBB] rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#81766B]">Client Isolation</p>
            <p className="text-sm font-medium text-[#302720] mt-1">
              Dedicated calendars, assets & reports per brand
            </p>
          </div>
          <div className="bg-[#F5F0E6] border border-[#D8CCBB] rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#81766B]">MERN + Firebase</p>
            <p className="text-sm font-medium text-[#302720] mt-1">
              MongoDB Atlas isolation, Firebase Auth & Storage
            </p>
          </div>
        </div>
      </div>

      {/* Right auth form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md sf-card p-8 sm:p-10">
          <div className="mb-7">
            <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">
              {mode === 'login' && 'Sign in to your workspace'}
              {mode === 'signup' && 'Activate invited account'}
              {mode === 'forgot' && 'Reset your password'}
              {mode === 'reset' && 'Set a new password'}
            </h2>
            <p className="text-sm text-[#81766B] mt-1">
              {mode === 'login' && 'Sign in with your individual account credentials.'}
              {mode === 'signup' && 'Complete setup for an email invited by Super Admin Manvi.'}
              {mode === 'forgot' && 'Enter your email and we will send a recovery link.'}
              {mode === 'reset' && 'Choose a strong password to secure your workspace.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 px-3.5 py-2.5 rounded-lg bg-[#F5E4E1] border border-[#DFBFB9] text-xs text-[#9E4738]">
              {error}
            </div>
          )}

          {info && (
            <div className="mb-5 px-3.5 py-2.5 rounded-lg bg-[#E7ECE4] border border-[#C8D3C2] text-xs text-[#465740]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Claire Vance"
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[#302720] mb-1.5">
                  {mode === 'login' ? 'Email or Username' : 'Work Email'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={mode === 'login' ? 'text' : 'email'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={mode === 'login' ? 'you@agency.co or manvi_admin' : 'you@agency.co'}
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#302720]">
                    {mode === 'reset' ? 'New Password' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                      }}
                      className="text-xs text-[#302720] hover:text-[#806451]"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#302720] mb-1.5">
                    Reset Token
                  </label>
                  <input
                    type="text"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste reset token"
                    className="sf-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#302720] mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="sf-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="sf-btn-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                'Please wait...'
              ) : (
                <>
                  <span>
                    {mode === 'login' && 'Sign In'}
                    {mode === 'signup' && 'Activate Account'}
                    {mode === 'forgot' && 'Send Recovery Link'}
                    {mode === 'reset' && 'Update Password'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {(mode === 'login' || mode === 'signup') && (
            <div className="mt-3">
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setError(null);
                  setLoading(true);
                  const res = await signInWithGoogle();
                  setLoading(false);
                  if (res.error) setError(res.error);
                }}
                className="sf-btn-secondary w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span className="w-4 h-4 rounded-full border border-[#49372F] flex items-center justify-center text-[10px] font-bold">
                  G
                </span>
                <span>Continue with Google (Firebase Auth)</span>
              </button>
              {!isFirebaseClientConfigured && (
                <p className="text-[11px] text-[#81766B] text-center mt-1.5">
                  Configure VITE_FIREBASE_* keys in .env to enable Google OAuth sign-in.
                </p>
              )}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[#D8CCBB] text-center text-xs text-[#81766B] space-y-2">
            {mode === 'login' ? (
              <>
                <p>Accounts are provisioned and managed individually by Super Admin Manvi.</p>
                <p>
                  Received an invite?{' '}
                  <button
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className="text-[#302720] font-medium hover:text-[#806451]"
                  >
                    Activate your invited account
                  </button>
                </p>
              </>
            ) : (
              <button
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className="text-[#302720] font-medium hover:text-[#806451]"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
