import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Plus,
  LayoutGrid,
  ChevronDown,
  Clock,
  FolderKanban,
  ShieldCheck,
  LogOut,
  Bell,
  CheckCheck,
  Trash2,
  Mail,
  MailCheck,
  KeyRound,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { IssueTypeIcon, UserAvatar } from './Icons';
import { STATUS_MAP, formatDateTime } from '../constants/jira';

export default function TopNav({
  currentUser,
  onLogout,
  onOpenCreateIssue,
  searchQuery,
  onSearchChange,
  searchResults,
  onSelectIssue,
  activeTopSection,
  onChangeTopSection,
  notifications = [],
  unreadCount = 0,
  onMarkNotificationRead,
  onMarkAllRead,
}) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === 'c' &&
        !e.metaKey &&
        !e.ctrlKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        onOpenCreateIssue();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onOpenCreateIssue]);

  const isSuperAdmin = currentUser?.system_role === 'super_admin';
  const isPM = currentUser?.system_role === 'project_manager';
  const canManageTeam = isSuperAdmin || isPM;

  return (
    <header className="h-13 bg-white border-b border-[#DFE1E6] px-4 flex items-center justify-between gap-4 shrink-0 z-30">
      <div className="flex items-center gap-4">
        {/* Brand */}
        <button
          onClick={() => onChangeTopSection('project')}
          className="flex items-center gap-2 text-[#172B4D] hover:opacity-85 transition cursor-pointer"
        >
          <span className="w-7 h-7 rounded-[4px] bg-[#0052CC] flex items-center justify-center text-white">
            <LayoutGrid size={15} strokeWidth={2.2} />
          </span>
          <span className="font-bold text-[15px] tracking-tight">TaskTracker</span>
        </button>

        {/* Simple Top Nav */}
        <nav className="hidden md:flex items-center gap-1 text-[13px] font-medium">
          <button
            onClick={() => onChangeTopSection('your-work')}
            className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'your-work'
                ? 'bg-[#E9F2FF] text-[#0052CC]'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <Clock size={14} />
            Your work
          </button>
          <button
            onClick={() => onChangeTopSection('project')}
            className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'project'
                ? 'bg-[#E9F2FF] text-[#0052CC]'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <FolderKanban size={14} />
            Projects
          </button>
          {canManageTeam && (
            <button
              onClick={() => onChangeTopSection('admin-users')}
              className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
                activeTopSection === 'admin-users'
                  ? 'bg-[#E9F2FF] text-[#0052CC]'
                  : 'text-[#42526E] hover:bg-[#F4F5F7]'
              }`}
            >
              <ShieldCheck size={14} />
              {isSuperAdmin ? 'Users & Teams' : 'My Team'}
            </button>
          )}
          {isSuperAdmin && (
            <>
              <button
                onClick={() => onChangeTopSection('admin-deleted')}
                className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
                  activeTopSection === 'admin-deleted'
                    ? 'bg-[#FFEBE6] text-[#BF2600]'
                    : 'text-[#42526E] hover:bg-[#F4F5F7]'
                }`}
              >
                <Trash2 size={14} />
                Deleted Tasks
              </button>
              <button
                onClick={() => onChangeTopSection('admin-email')}
                className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
                  activeTopSection === 'admin-email'
                    ? 'bg-[#E9F2FF] text-[#0052CC]'
                    : 'text-[#42526E] hover:bg-[#F4F5F7]'
                }`}
              >
                <Mail size={14} />
                Email Config
              </button>
              <button
                onClick={() => onChangeTopSection('admin-email-logs')}
                className={`px-3 py-1.5 rounded-[4px] transition cursor-pointer flex items-center gap-1.5 ${
                  activeTopSection === 'admin-email-logs'
                    ? 'bg-[#E9F2FF] text-[#0052CC]'
                    : 'text-[#42526E] hover:bg-[#F4F5F7]'
                }`}
              >
                <MailCheck size={14} />
                Email Logs
              </button>
            </>
          )}
        </nav>

        <button
          onClick={onOpenCreateIssue}
          className="bg-[#0052CC] hover:bg-[#0747A6] text-white text-[13px] font-semibold px-3 py-1.5 rounded-[4px] flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} />
          Create
        </button>
      </div>

      {/* Right: Search + Notification Bell + Account */}
      <div className="flex items-center gap-2.5">
        <div className="relative w-48 sm:w-64">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks... (/)"
            className="w-full h-8 pl-8 pr-3 text-[13px] bg-[#F4F5F7] border border-transparent rounded-[4px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none transition"
          />

          {searchFocused && searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-9 bg-white border border-[#DFE1E6] rounded-[4px] shadow-lg max-h-80 overflow-y-auto z-50">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B778C] border-b border-[#EBECF0]">
                Results ({searchResults.length})
              </div>
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-[13px] text-[#6B778C] text-center">No issues found</div>
              ) : (
                searchResults.map((iss) => {
                  const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                  return (
                    <button
                      key={iss.id}
                      onMouseDown={() => onSelectIssue(iss.id)}
                      className="w-full px-3 py-2 text-left hover:bg-[#F4F5F7] flex items-center justify-between gap-2 border-b border-[#F4F5F7] last:border-b-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <IssueTypeIcon type={iss.type} size={13} />
                        <span className="font-mono text-[12px] text-[#6B778C] shrink-0">{iss.issue_key}</span>
                        <span className="text-[13px] text-[#172B4D] truncate">{iss.title}</span>
                      </div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${st.bg} ${st.text}`}>
                        {st.label}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((v) => !v);
              setUserMenuOpen(false);
            }}
            className="relative p-2 rounded-full hover:bg-[#F4F5F7] text-[#42526E] transition cursor-pointer"
            title="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DE350B] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 top-10 w-80 sm:w-96 bg-white border border-[#DFE1E6] rounded-[6px] shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#EBECF0] flex items-center justify-between bg-[#FAFBFC]">
                  <span className="text-[13px] font-semibold text-[#172B4D]">
                    Notifications {unreadCount > 0 && `(${unreadCount})`}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      onClick={onMarkAllRead}
                      className="text-[12px] text-[#0052CC] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck size={13} />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#EBECF0]">
                  {notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center text-[13px] text-[#6B778C]">
                      No notifications yet. You&apos;ll be notified when tasks are assigned to you or updated.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          if (!n.is_read) onMarkNotificationRead?.(n.id);
                          setNotifOpen(false);
                          if (n.issue_id) onSelectIssue(n.issue_id);
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-[#F4F5F7] flex items-start gap-2.5 transition cursor-pointer ${
                          !n.is_read ? 'bg-[#E9F2FF]/60' : 'bg-white'
                        }`}
                      >
                        <UserAvatar
                          user={
                            n.actor_name
                              ? {
                                  name: n.actor_name,
                                  initials: n.actor_initials,
                                  avatar_color: n.actor_color,
                                }
                              : null
                          }
                          size={26}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] text-[#172B4D] leading-snug">{n.message}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] text-[#6B778C]">{formatDateTime(n.created_at)}</span>
                            {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#0052CC]" />}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Account Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setUserMenuOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full hover:bg-[#F4F5F7] transition cursor-pointer"
            title="Account menu"
          >
            <UserAvatar user={currentUser} size={26} />
            <span className="hidden lg:inline text-[12.5px] font-medium text-[#172B4D]">
              {currentUser?.name}
            </span>
            <ChevronDown size={13} className="text-[#42526E]" />
          </button>

          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 top-10 w-64 bg-white border border-[#DFE1E6] rounded-[6px] shadow-xl py-2 z-50">
                <div className="px-3.5 py-2 border-b border-[#EBECF0]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                      {currentUser?.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        isSuperAdmin
                          ? 'bg-[#DEEBFF] text-[#0747A6]'
                          : isPM
                          ? 'bg-[#EAE6FF] text-[#403294]'
                          : 'bg-[#EBECF0] text-[#42526E]'
                      }`}
                    >
                      {isSuperAdmin ? 'Super Admin' : isPM ? 'Project Manager' : 'User'}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#6B778C] truncate">{currentUser?.email}</div>
                </div>

                {canManageTeam && (
                  <button
                    onClick={() => {
                      onChangeTopSection('admin-users');
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F4F5F7] flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck size={14} className="text-[#0052CC]" />
                    {isSuperAdmin ? 'Manage Users & Teams' : 'Manage My Team'}
                  </button>
                )}

                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    setCurrPass('');
                    setNewPass('');
                    setConfirmPass('');
                    setPwError('');
                    setPwSuccess('');
                    setShowResetModal(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F4F5F7] flex items-center gap-2 cursor-pointer"
                >
                  <KeyRound size={14} className="text-[#5E6C84]" />
                  Reset Password
                </button>

                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full px-3.5 py-2 text-left text-[13px] text-[#BF2600] hover:bg-[#FFEBE6]/60 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut size={14} />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Reset / Change Password Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4">
          <div className="bg-white w-full max-w-md rounded-[6px] shadow-2xl border border-[#DFE1E6]">
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#172B4D] flex items-center gap-2">
                <KeyRound size={16} className="text-[#0052CC]" />
                Reset Password
              </h2>
              <button
                onClick={() => setShowResetModal(false)}
                className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPwError('');
                setPwSuccess('');
                if (newPass !== confirmPass) {
                  setPwError('New passwords do not match.');
                  return;
                }
                setPwSaving(true);
                try {
                  const res = await api.changePassword({
                    current_password: currPass,
                    new_password: newPass,
                  });
                  setPwSuccess(res.message || 'Password updated.');
                  setCurrPass('');
                  setNewPass('');
                  setConfirmPass('');
                } catch (err) {
                  setPwError(err.message);
                } finally {
                  setPwSaving(false);
                }
              }}
              className="p-5 space-y-3.5"
            >
              {pwError && (
                <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12.5px] font-medium">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="px-3 py-2 rounded bg-[#E3FCEF] text-[#006644] text-[12.5px] font-medium">
                  {pwSuccess}
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div className="pt-2 border-t border-[#EBECF0] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setPwError('');
                    setPwSuccess('');
                    try {
                      await api.forgotPassword(currentUser?.email);
                      setPwSuccess(`Reset link sent to ${currentUser?.email}.`);
                    } catch (err) {
                      setPwError(err.message);
                    }
                  }}
                  className="text-[12px] text-[#0052CC] hover:underline cursor-pointer"
                >
                  Send reset link to my email
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetModal(false)}
                    className="px-3 py-1.5 rounded-[4px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer disabled:opacity-60"
                  >
                    {pwSaving ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
