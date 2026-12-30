import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, Sparkles, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isFirebaseClientConfigured } from '../../lib/firebaseClient';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

export const AuthView: React.FC = () => {
  const {
    signIn,
    signInWithGoogle,
    signUp,
    requestPasswordReset,
    completePasswordReset,
    enterPreviewMode,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Please enter your email and password.');
        return;
      }
      setLoading(true);
      const res = await signIn(email.trim(), password);
      setLoading(false);
      if (res.error) setError(res.error);
    } else if (mode === 'signup') {
      if (!fullName.trim() || !email.trim() || password.length < 6) {
        setError('Enter your full name, valid email, and a password of at least 6 characters.');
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
      if (password.length < 6 || password !== confirmPassword) {
        setError('Passwords must match and be at least 6 characters.');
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
              {mode === 'signup' && 'Create your agency account'}
              {mode === 'forgot' && 'Reset your password'}
              {mode === 'reset' && 'Set a new password'}
            </h2>
            <p className="text-sm text-[#81766B] mt-1">
              {mode === 'login' && 'Access your workspaces, client calendars, and reports.'}
              {mode === 'signup' && 'Provision a private workspace backed by MongoDB Atlas.'}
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
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#81766B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@agency.co"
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
                    {mode === 'signup' && 'Create Account'}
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

          <div className="mt-5 pt-5 border-t border-[#D8CCBB] space-y-2.5">
            <button
              type="button"
              onClick={() => void enterPreviewMode('super_admin')}
              className="sf-btn-secondary w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#81766B]" />
              <span>Sign In as Seeded Super Admin</span>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void enterPreviewMode('company_manager')}
                className="sf-btn-secondary py-1.5 px-2 text-[11px]"
              >
                Company Manager
              </button>
              <button
                type="button"
                onClick={() => void enterPreviewMode('team_member')}
                className="sf-btn-secondary py-1.5 px-2 text-[11px]"
              >
                Team Member
              </button>
              <button
                type="button"
                onClick={() => void enterPreviewMode('client', 'comp-visa-nation')}
                className="sf-btn-secondary py-1.5 px-2 text-[11px]"
              >
                Client (Visa Nation)
              </button>
              <button
                type="button"
                onClick={() => void enterPreviewMode('client', 'comp-finemark')}
                className="sf-btn-secondary py-1.5 px-2 text-[11px]"
              >
                Client (FineMark)
              </button>
            </div>
            <p className="text-[11px] text-[#81766B] text-center">
              Quick role buttons authenticate via JWT + bcrypt against seeded MongoDB accounts.
            </p>
          </div>

          <div className="mt-6 text-center text-xs text-[#81766B]">
            {mode === 'login' ? (
              <>
                New to PLANNER?{' '}
                <button
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="text-[#302720] font-medium hover:text-[#806451]"
                >
                  Create an account
                </button>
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
