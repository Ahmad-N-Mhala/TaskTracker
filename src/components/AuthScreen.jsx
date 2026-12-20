import React, { useState } from 'react';
import { LayoutGrid, ShieldCheck, UserPlus, LogIn, KeyRound, Mail } from 'lucide-react';
import { api, setStoredToken } from '../api/client';

export default function AuthScreen({ onAuthenticated, initialMode, initialToken = '' }) {
  const detectMode = () => {
    if (initialMode) return initialMode;
    if (window.location.pathname === '/reset-password') return 'reset';
    if (window.location.pathname === '/forgot-password') return 'forgot';
    return 'login';
  };

  const [mode, setMode] = useState(detectMode); // 'login' | 'register' | 'forgot' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(
    () => initialToken || new URLSearchParams(window.location.search).get('token') || ''
  );
  const [role, setRole] = useState('Developer');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccess('');
    if (nextMode === 'forgot') {
      window.history.replaceState({}, '', '/forgot-password');
    } else if (nextMode === 'login' && (window.location.pathname === '/reset-password' || window.location.pathname === '/forgot-password')) {
      window.history.replaceState({}, '', '/');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await api.forgotPassword(email);
        setSuccess(res.message || 'Password reset link sent.');
      } else if (mode === 'reset') {
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          setLoading(false);
          return;
        }
        const res = await api.resetPassword({ token: resetToken, password });
        setSuccess(res.message || 'Password reset! You can now log in.');
        setPassword('');
        setConfirmPassword('');
        setTimeout(() => switchMode('login'), 1500);
      } else {
        const res =
          mode === 'login'
            ? await api.login({ email, password })
            : await api.register({ name, email, password, role });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail) => {
    switchMode('login');
    setEmail(demoEmail);
    setPassword('password123');
  };

  const heading =
    mode === 'login'
      ? 'Log in to continue'
      : mode === 'register'
      ? 'Create your account'
      : mode === 'forgot'
      ? 'Reset your password'
      : 'Set a new password';

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-[6px] shadow-xl border border-[#DFE1E6] p-8">
        {/* Brand */}
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <span className="w-9 h-9 rounded-[4px] bg-[#0052CC] flex items-center justify-center text-white shadow-xs">
            <LayoutGrid size={20} strokeWidth={2.2} />
          </span>
          <div>
            <div className="font-bold text-[20px] text-[#172B4D] leading-none">TaskTracker</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] mt-0.5">
              Jira Workspace
            </div>
          </div>
        </div>

        <h1 className="text-[16px] font-semibold text-[#172B4D] text-center mb-5">{heading}</h1>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 px-3 py-2 rounded-[4px] bg-[#E3FCEF] text-[#006644] text-[13px] font-medium">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Job Title</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Frontend Developer"
                  className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
              />
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Reset Token *</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full h-9 px-3 text-[12.5px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-semibold text-[#42526E]">Password *</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-[11.5px] text-[#0052CC] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-9 bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-[13.5px] rounded-[4px] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {mode === 'login' ? (
              <LogIn size={15} />
            ) : mode === 'register' ? (
              <UserPlus size={15} />
            ) : mode === 'forgot' ? (
              <Mail size={15} />
            ) : (
              <KeyRound size={15} />
            )}
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Log in'
              : mode === 'register'
              ? 'Create account'
              : mode === 'forgot'
              ? 'Send reset link'
              : 'Reset password'}
          </button>
        </form>

        {mode !== 'login' && (
          <div className="mt-4 text-center text-[13px] text-[#5E6C84] space-y-1">
            <div>
              Back to{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[#0052CC] font-semibold hover:underline cursor-pointer"
              >
                Log in
              </button>
            </div>
          </div>
        )}

        {/* Quick Demo Credentials */}
        {mode === 'login' && (
          <div className="mt-6 pt-4 border-t border-[#EBECF0]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B778C] mb-2">
              Quick Demo Sign-In (password: password123)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => quickFill('ahmad@acme.dev')}
                className="px-2.5 py-2 rounded-[4px] bg-[#DEEBFF]/60 hover:bg-[#DEEBFF] text-left border border-[#B3D4FF] cursor-pointer"
              >
                <div className="flex items-center gap-1 text-[12px] font-semibold text-[#0747A6]">
                  <ShieldCheck size={13} />
                  Super Admin
                </div>
                <div className="text-[11px] text-[#42526E] truncate">ahmad@acme.dev</div>
              </button>
              <button
                type="button"
                onClick={() => quickFill('sarah@acme.dev')}
                className="px-2.5 py-2 rounded-[4px] bg-[#F4F5F7] hover:bg-[#EBECF0] text-left border border-[#DFE1E6] cursor-pointer"
              >
                <div className="text-[12px] font-semibold text-[#172B4D]">Standard User</div>
                <div className="text-[11px] text-[#42526E] truncate">sarah@acme.dev</div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
