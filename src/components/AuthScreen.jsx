import React, { useState } from 'react';
import { UserPlus, LogIn, KeyRound, Mail, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import { api, setStoredToken } from '../api/client';

export default function AuthScreen({ onAuthenticated, initialMode, initialToken = '', theme = 'light', onChangeTheme }) {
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
  const [showPassword, setShowPassword] = useState(false);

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

  const heading =
    mode === 'login'
      ? 'Log in to continue'
      : mode === 'register'
      ? 'Create your account'
      : mode === 'forgot'
      ? 'Reset your password'
      : 'Set a new password';

  return (
    <div className="relative min-h-screen bg-[#F4F5F7] flex flex-col items-center justify-center p-4">
      <button
        type="button"
        onClick={() => onChangeTheme?.(theme === 'dark' ? 'light' : 'dark')}
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="fixed top-4 right-4 px-3 py-1.5 rounded-full bg-white border border-[#DFE1E6] shadow-sm hover:bg-[#EBECF0] text-[#42526E] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer transition"
      >
        {theme === 'dark' ? (
          <>
            <Sun size={14} className="text-[#E3B341]" />
            <span>Light Mode</span>
          </>
        ) : (
          <>
            <Moon size={14} />
            <span>Dark Mode</span>
          </>
        )}
      </button>

      <div className="w-full max-w-md bg-white rounded-[6px] shadow-xl border border-[#DFE1E6] p-8">
        {/* Brand */}
        <div className="flex flex-col items-center justify-center gap-2 mb-6">
          <span className="hnw-logo-wrap inline-flex items-center">
            <img
              src="/hnw-logo.png"
              alt="HNW Logo"
              className="h-12 w-auto object-contain"
            />
          </span>
          <div className="text-center">
            <div className="font-bold text-[19px] text-[#172B4D] leading-tight">HNW Task Tracker</div>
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
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-9 pl-3 pr-9 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B778C] hover:text-[#172B4D] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Confirm New Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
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
                    className="text-[11.5px] text-[#2dbb99] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-9 pl-3 pr-9 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B778C] hover:text-[#172B4D] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-9 bg-[#2dbb99] hover:bg-[#1E8A70] text-white font-semibold text-[13.5px] rounded-[4px] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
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
                className="text-[#2dbb99] font-semibold hover:underline cursor-pointer"
              >
                Log in
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
