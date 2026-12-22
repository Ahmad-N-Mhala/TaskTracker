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
  BarChart3,
  CheckSquare,
  SlidersHorizontal,
  Menu,
  GanttChartSquare,
  UserCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import { api } from '../api/client';
import { IssueTypeIcon, UserAvatar } from './Icons';
import { STATUS_MAP, formatDateTime } from '../constants/jira';

export default function TopNav({
  currentUser,
  onLogout,
  theme = 'light',
  onChangeTheme,
  onOpenCreateIssue,
  searchQuery,
  onSearchChange,
  searchResults,
  users = [],
  onSelectUser,
  onSelectIssue,
  activeTopSection,
  activeView,
  onChangeTopSection,
  notifications = [],
  unreadCount = 0,
  onMarkNotificationRead,
  onMarkNotificationUnread,
  onMarkAllRead,
}) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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

  const isSuperAdmin = currentUser?.system_role === 'super_admin';
  const isDirector = currentUser?.system_role === 'director';
  const isVerticalLead = currentUser?.system_role === 'vertical_lead';
  const isManager = isDirector || isVerticalLead;
  const canManageTeam = isSuperAdmin || isManager;
  const isAdminSection = activeTopSection?.startsWith('admin-');
  const showCreateButton =
    ['tasks', 'your-work', 'gantt'].includes(activeTopSection) ||
    (activeTopSection === 'project' && activeView !== 'settings');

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
        showCreateButton &&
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
  }, [onOpenCreateIssue, showCreateButton]);

  return (
    <header className="h-14 bg-white border-b border-[#DFE1E6] px-5 flex items-center justify-between gap-4 shrink-0 z-30 shadow-[0_1px_2px_rgba(9,30,66,0.03)]">
      <div className="flex items-center gap-4">
        {/* Mobile Nav Toggle */}
        <div className="relative md:hidden">
          <button
            onClick={() => setMobileNavOpen((v) => !v)}
            className="p-1.5 rounded-[5px] hover:bg-[#F4F5F7] text-[#42526E] cursor-pointer"
            title="Menu"
          >
            <Menu size={18} />
          </button>
          {mobileNavOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMobileNavOpen(false)} />
              <div className="absolute left-0 top-10 w-56 bg-white border border-[#DFE1E6] rounded-[8px] shadow-xl py-1.5 z-50">
                {[
                  ['your-work', 'Your work'],
                  ['tasks', 'Tasks'],
                  ['project', 'Projects'],
                  ['gantt', 'Gantt Chart'],
                  ...(isSuperAdmin ? [['admin-dashboard', 'Teams Dashboard']] : []),
                  ...(canManageTeam ? [['admin-users', isSuperAdmin ? 'Users & Teams' : 'My Team']] : []),
                  ...(isSuperAdmin
                    ? [
                        ['admin-deleted', 'Deleted Tasks'],
                        ['admin-email', 'Email Config'],
                        ['admin-email-logs', 'Email Logs'],
                      ]
                    : []),
                ].map(([sec, lbl]) => (
                  <button
                    key={sec}
                    onClick={() => {
                      onChangeTopSection(sec);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full px-3.5 py-2 text-left text-[13px] cursor-pointer ${
                      activeTopSection === sec
                        ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                        : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Brand */}
        <button
          onClick={() => onChangeTopSection('project')}
          className="flex items-center gap-2.5 text-[#172B4D] hover:opacity-85 transition cursor-pointer"
        >
          <span className="hnw-logo-wrap inline-flex items-center shrink-0">
            <img
              src="/hnw-logo.png"
              alt="HNW Logo"
              className="h-7 w-auto object-contain shrink-0"
            />
          </span>
          <span className="hidden sm:inline font-bold text-[15px] tracking-tight whitespace-nowrap">HNW Task Tracker</span>
        </button>

        {/* Clean Primary Nav */}
        <nav className="hidden md:flex items-center gap-1 text-[13px] font-medium">
          <button
            onClick={() => onChangeTopSection('your-work')}
            className={`px-3 py-1.5 rounded-[5px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'your-work'
                ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <Clock size={14} />
            Your work
          </button>
          <button
            onClick={() => onChangeTopSection('tasks')}
            className={`px-3 py-1.5 rounded-[5px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'tasks'
                ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <CheckSquare size={14} />
            Tasks
          </button>
          <button
            onClick={() => onChangeTopSection('project')}
            className={`px-3 py-1.5 rounded-[5px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'project'
                ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <FolderKanban size={14} />
            Projects
          </button>
          <button
            onClick={() => onChangeTopSection('gantt')}
            className={`px-3 py-1.5 rounded-[5px] transition cursor-pointer flex items-center gap-1.5 ${
              activeTopSection === 'gantt'
                ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                : 'text-[#42526E] hover:bg-[#F4F5F7]'
            }`}
          >
            <GanttChartSquare size={14} />
            Gantt Chart
          </button>

          {/* Consolidated Admin Dropdown */}
          {canManageTeam && (
            <div className="relative">
              <button
                onClick={() => {
                  setAdminMenuOpen((v) => !v);
                  setNotifOpen(false);
                  setUserMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-[5px] transition cursor-pointer flex items-center gap-1.5 ${
                  isAdminSection
                    ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                    : 'text-[#42526E] hover:bg-[#F4F5F7]'
                }`}
              >
                <SlidersHorizontal size={14} />
                <span>{isSuperAdmin ? 'Admin' : 'My Team'}</span>
                <ChevronDown size={13} />
              </button>

              {adminMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setAdminMenuOpen(false)} />
                  <div className="absolute left-0 top-10 w-60 bg-white border border-[#DFE1E6] rounded-[8px] shadow-xl py-1.5 z-50">
                    {isSuperAdmin && (
                      <button
                        onClick={() => {
                          onChangeTopSection('admin-dashboard');
                          setAdminMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                          activeTopSection === 'admin-dashboard'
                            ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                            : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                        }`}
                      >
                        <BarChart3 size={15} className="text-[#2dbb99]" />
                        Teams &amp; Projects Dashboard
                      </button>
                    )}

                    {isSuperAdmin && (
                      <button
                        onClick={() => {
                          onChangeTopSection('admin-workload');
                          setAdminMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                          activeTopSection === 'admin-workload'
                            ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                            : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                        }`}
                      >
                        <Clock size={15} className="text-[#6554C0]" />
                        Team Workload Report
                      </button>
                    )}

                    <button
                      onClick={() => {
                        onChangeTopSection('admin-users');
                        setAdminMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                        activeTopSection === 'admin-users'
                          ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                          : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <ShieldCheck size={15} className="text-[#2dbb99]" />
                      {isSuperAdmin ? 'Users, Roles & Teams' : 'Manage My Team'}
                    </button>

                    {isSuperAdmin && (
                      <>
                        <div className="my-1 border-t border-[#EBECF0]" />
                        <button
                          onClick={() => {
                            onChangeTopSection('admin-deleted');
                            setAdminMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                            activeTopSection === 'admin-deleted'
                              ? 'bg-[#FFEBE6] text-[#BF2600] font-semibold'
                              : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <Trash2 size={15} className="text-[#DE350B]" />
                          Deleted Tasks
                        </button>
                        <button
                          onClick={() => {
                            onChangeTopSection('admin-email');
                            setAdminMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                            activeTopSection === 'admin-email'
                              ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                              : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <Mail size={15} className="text-[#2dbb99]" />
                          Email Config &amp; Templates
                        </button>
                        <button
                          onClick={() => {
                            onChangeTopSection('admin-email-logs');
                            setAdminMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2.5 cursor-pointer ${
                            activeTopSection === 'admin-email-logs'
                              ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                              : 'text-[#172B4D] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <MailCheck size={15} className="text-[#00875A]" />
                          Email Delivery Logs
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </nav>

        {showCreateButton && (
          <button
            onClick={onOpenCreateIssue}
            className="bg-[#2dbb99] hover:bg-[#1E8A70] text-white text-[13px] font-semibold px-2.5 sm:px-3.5 py-1.5 rounded-[5px] flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span className="hidden sm:inline">Create</span>
          </button>
        )}
      </div>

      {/* Right: Search + Notification Bell + Account */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        <div className="relative w-32 sm:w-56 md:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B778C]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks or users... (/)"
            className="w-full h-8.5 pl-8.5 pr-3 text-[13px] bg-[#F4F5F7] border border-transparent rounded-[6px] focus:bg-white focus:border-[#45CCA9] transition"
          />

          {searchFocused && searchQuery.trim() && (() => {
            const q = searchQuery.trim().toLowerCase();
            const userResults = users
              .filter(
                (u) =>
                  (u.name || '').toLowerCase().includes(q) ||
                  (u.email || '').toLowerCase().includes(q) ||
                  (u.role || '').toLowerCase().includes(q)
              )
              .slice(0, 6);
            return (
              <div className="absolute left-0 right-0 top-10 bg-white border border-[#DFE1E6] rounded-[8px] shadow-xl max-h-96 overflow-y-auto z-50">
                {userResults.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B778C] bg-[#FAFBFC] border-b border-[#EBECF0]">
                      People ({userResults.length})
                    </div>
                    {userResults.map((u) => (
                      <button
                        key={u.id}
                        onMouseDown={() => {
                          onSelectUser?.(u.id);
                          setSearchFocused(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[#F4F5F7] flex items-center justify-between gap-2 border-b border-[#EBECF0] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar user={u} size={24} />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[#172B4D] truncate">{u.name}</div>
                            <div className="text-[11px] text-[#6B778C] truncate">
                              {u.role || u.email}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-[#E6F8F3] text-[#1E8A70] shrink-0">
                          Profile
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B778C] bg-[#FAFBFC] border-b border-[#EBECF0]">
                  Tasks ({searchResults.length})
                </div>
                {searchResults.length === 0 ? (
                  <div className="px-3 py-4 text-[13px] text-[#6B778C] text-center">No tasks found</div>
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
            );
          })()}
        </div>

        {/* Theme Toggle (Light / Dark) */}
        <button
          type="button"
          onClick={() => onChangeTheme?.(theme === 'dark' ? 'light' : 'dark')}
          className="p-2 rounded-full hover:bg-[#F4F5F7] text-[#42526E] transition cursor-pointer"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={18} className="text-[#E3B341]" /> : <Moon size={18} />}
        </button>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((v) => !v);
              setUserMenuOpen(false);
              setAdminMenuOpen(false);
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
              <div className="absolute right-0 top-11 w-80 sm:w-96 bg-white border border-[#DFE1E6] rounded-[8px] shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#EBECF0] flex items-center justify-between bg-[#FAFBFC]">
                  <span className="text-[13px] font-semibold text-[#172B4D]">
                    Notifications {unreadCount > 0 && `(${unreadCount})`}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      onClick={onMarkAllRead}
                      className="text-[12px] text-[#2dbb99] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck size={13} />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#EBECF0]">
                  {notifications.length === 0 ? (
                    <div className="py-8 px-4 text-center text-[13px] text-[#6B778C]">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (!n.is_read) onMarkNotificationRead?.(n.id);
                          setNotifOpen(false);
                          if (n.issue_id) onSelectIssue(n.issue_id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (!n.is_read) onMarkNotificationRead?.(n.id);
                            setNotifOpen(false);
                            if (n.issue_id) onSelectIssue(n.issue_id);
                          }
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-[#F4F5F7] flex items-start gap-2.5 transition cursor-pointer ${
                          !n.is_read ? 'bg-[#EBF9F5]/60' : 'bg-white'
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
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-[#6B778C]">{formatDateTime(n.created_at)}</span>
                              {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#2dbb99]" />}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (n.is_read) onMarkNotificationUnread?.(n.id);
                                else onMarkNotificationRead?.(n.id);
                              }}
                              className="text-[11px] font-medium text-[#2dbb99] hover:underline shrink-0 cursor-pointer"
                            >
                              {n.is_read ? 'Mark unread' : 'Mark read'}
                            </button>
                          </div>
                        </div>
                      </div>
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
              setAdminMenuOpen(false);
            }}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-[#F4F5F7] transition cursor-pointer"
            title="Account menu"
          >
            <UserAvatar user={currentUser} size={28} />
            <span className="hidden lg:inline text-[13px] font-medium text-[#172B4D]">
              {currentUser?.name}
            </span>
            <ChevronDown size={13} className="text-[#42526E]" />
          </button>

          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 top-11 w-64 bg-white border border-[#DFE1E6] rounded-[8px] shadow-xl py-2 z-50">
                <div className="px-3.5 py-2 border-b border-[#EBECF0]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                      {currentUser?.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        isSuperAdmin
                          ? 'bg-[#E6F8F3] text-[#1E8A70]'
                          : isDirector
                          ? 'bg-[#FFFAE6] text-[#974F0C]'
                          : isVerticalLead
                          ? 'bg-[#EAE6FF] text-[#403294]'
                          : 'bg-[#EBECF0] text-[#42526E]'
                      }`}
                    >
                      {isSuperAdmin ? 'Super Admin' : isDirector ? 'Director' : isVerticalLead ? 'Vertical Lead' : 'User'}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#6B778C] truncate">{currentUser?.email}</div>
                </div>

                <button
                  onClick={() => {
                    onChangeTopSection('profile');
                    setUserMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F4F5F7] flex items-center gap-2 cursor-pointer"
                >
                  <UserCircle2 size={14} className="text-[#2dbb99]" />
                  Profile &amp; Photo
                </button>

                {canManageTeam && (
                  <button
                    onClick={() => {
                      onChangeTopSection('admin-users');
                      setUserMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] text-[#172B4D] hover:bg-[#F4F5F7] flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck size={14} className="text-[#2dbb99]" />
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

                <div className="px-3.5 py-2 border-t border-b border-[#EBECF0] my-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] mb-1.5">
                    Appearance
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeTheme?.('light')}
                      className={`px-2.5 py-1.5 rounded-[5px] text-[12px] font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        theme !== 'dark'
                          ? 'bg-[#EBF9F5] text-[#2dbb99] border-[#45CCA9]'
                          : 'bg-[#FAFBFC] text-[#42526E] border-[#DFE1E6] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <Sun size={13} />
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme?.('dark')}
                      className={`px-2.5 py-1.5 rounded-[5px] text-[12px] font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#EBF9F5] text-[#2dbb99] border-[#45CCA9]'
                          : 'bg-[#FAFBFC] text-[#42526E] border-[#DFE1E6] hover:bg-[#F4F5F7]'
                      }`}
                    >
                      <Moon size={13} />
                      Dark
                    </button>
                  </div>
                </div>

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
          <div className="bg-white w-full max-w-md rounded-[8px] shadow-2xl border border-[#DFE1E6]">
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#172B4D] flex items-center gap-2">
                <KeyRound size={16} className="text-[#2dbb99]" />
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
                  className="text-[12px] text-[#2dbb99] hover:underline cursor-pointer"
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
                    className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white cursor-pointer disabled:opacity-60"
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
