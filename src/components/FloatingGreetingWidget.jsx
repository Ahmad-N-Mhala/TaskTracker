import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCheck, Sparkles, X } from 'lucide-react';
import { UserAvatar } from './Icons';
import { formatDateTime } from '../constants/jira';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function AiCompanionBot({ hasUpdates = false }) {
  return (
    <div className="relative flex items-center justify-center shrink-0 select-none group w-14 h-14 sm:w-[84px] sm:h-[84px]">
      {/* Ambient teal aura */}
      <span
        className="absolute inset-0.5 rounded-full animate-hnw-ai-pulse pointer-events-none"
        style={{
          background: hasUpdates
            ? 'radial-gradient(circle, rgba(45,187,153,0.45) 0%, rgba(30,138,112,0.14) 65%, transparent 78%)'
            : 'radial-gradient(circle, rgba(45,187,153,0.22) 0%, transparent 75%)',
        }}
      />

      {/* Floating 3D-style Mascot SVG */}
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full animate-hnw-ai-float drop-shadow-[0_8px_14px_rgba(9,30,66,0.24)] transition-transform duration-200 group-hover:scale-108"
      >
        <defs>
          <linearGradient id="botBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id="botVisorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="botAccentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#45CCA9" />
            <stop offset="100%" stopColor="#1E8A70" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="50" cy="91" rx="20" ry="4" fill="rgba(9,30,66,0.16)" />

        {/* Left & Right floating ear/wing fins */}
        <g className="animate-hnw-bot-wave">
          <ellipse
            cx="15"
            cy="49"
            rx="9"
            ry="5"
            transform="rotate(-18 15 49)"
            fill="url(#botBodyGrad)"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <circle cx="13" cy="49" r="2.2" fill="#2dbb99" />
        </g>
        <g className="animate-hnw-bot-wave" style={{ animationDelay: '0.4s' }}>
          <ellipse
            cx="85"
            cy="49"
            rx="9"
            ry="5"
            transform="rotate(18 85 49)"
            fill="url(#botBodyGrad)"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <circle cx="87" cy="49" r="2.2" fill="#2dbb99" />
        </g>

        {/* Antenna */}
        <line x1="50" y1="18" x2="50" y2="10" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="50" cy="9" r="4" fill="url(#botAccentGrad)" />

        {/* Main Rounded Capsule Body */}
        <rect
          x="21"
          y="18"
          width="58"
          height="63"
          rx="28"
          fill="url(#botBodyGrad)"
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Dark Visor */}
        <rect x="25" y="23" width="50" height="33" rx="18" fill="url(#botVisorGrad)" />
        {/* Subtle visor gloss */}
        <path
          d="M 32 29 Q 50 24 68 29"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Happy Curved Eyes (^ ^) with blink */}
        <g className="animate-hnw-bot-blink">
          <path
            d="M 35 42 Q 40 34 45 42"
            fill="none"
            stroke="#45CCA9"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M 55 42 Q 60 34 65 42"
            fill="none"
            stroke="#45CCA9"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>

        {/* Lower collar accent line */}
        <path d="M 30 62 Q 50 67 70 62" fill="none" stroke="#2dbb99" strokeWidth="2" strokeLinecap="round" opacity="0.65" />

        {/* Chest Star Emblem */}
        <path
          d="M 50 67 L 52 71.5 L 56.5 72 L 53 75 L 54 79.5 L 50 77 L 46 79.5 L 47 75 L 43.5 72 L 48 71.5 Z"
          fill="url(#botAccentGrad)"
        />
      </svg>
    </div>
  );
}

export default function FloatingGreetingWidget({
  currentUser,
  notifications = [],
  onSelectIssue,
  onMarkNotificationRead,
  onMarkAllRead,
}) {
  const [listOpen, setListOpen] = useState(false);
  const [bubbleDismissed, setBubbleDismissed] = useState(false);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.is_read),
    [notifications]
  );

  if (!currentUser) return null;

  const greeting = getTimeGreeting();
  const unreadCount = unreadNotifications.length;
  const latestUnread = unreadNotifications[0] || null;
  const firstName = (currentUser.name || 'User').split(/\s+/)[0];

  const handleBotClick = () => {
    if (listOpen) {
      setListOpen(false);
    } else if (bubbleDismissed) {
      setBubbleDismissed(false);
    } else {
      setListOpen(true);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5">
      {/* Unread Updates Panel */}
      {listOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setListOpen(false)} />
          <div className="relative z-40 w-[calc(100vw-2rem)] sm:w-[390px] bg-white border border-[#DFE1E6] rounded-[14px] shadow-[0_20px_50px_rgba(9,30,66,0.28)] overflow-hidden animate-hnw-fade-in">
            <div className="px-4 py-3 bg-gradient-to-r from-[#2dbb99]/15 via-[#45CCA9]/10 to-transparent border-b border-[#EBECF0] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles size={16} className="text-[#2dbb99] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[#172B4D] truncate">
                    {greeting}, {firstName}
                  </div>
                  <div className="text-[11px] text-[#5E6C84]">
                    {unreadCount > 0
                      ? `You have ${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
                      : "You're all good for now"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkAllRead?.()}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E6F8F3] text-[#2dbb99] hover:bg-[#A8E6D6]/40 flex items-center gap-1 cursor-pointer transition"
                  >
                    <CheckCheck size={12} />
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setListOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer transition"
                  aria-label="Close unread notifications"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="max-h-[320px] overflow-y-auto divide-y divide-[#EBECF0]">
              {unreadCount === 0 ? (
                <div className="py-9 px-5 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-[#E3FCEF] text-[#00875A] flex items-center justify-center mx-auto">
                    <Sparkles size={18} />
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#172B4D]">
                    You&apos;re all good for now!
                  </div>
                  <div className="text-[11.5px] text-[#6B778C]">
                    No new updates right now — I&apos;ll notify you as soon as something arrives.
                  </div>
                </div>
              ) : (
                unreadNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onMarkNotificationRead?.(n.id);
                      setListOpen(false);
                      if (n.issue_id) onSelectIssue?.(n.issue_id);
                    }}
                    className="group w-full px-4 py-2.5 text-left bg-[#EBF9F5]/60 hover:bg-[#F4F5F7] border-l-[3px] border-l-[#2dbb99] flex items-start gap-2.5 transition cursor-pointer"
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
                      size={28}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] text-[#172B4D] leading-snug font-medium">
                        {n.message}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[10.5px] text-[#6B778C]">{formatDateTime(n.created_at)}</span>
                        {n.issue_id && (
                          <span className="text-[10.5px] font-semibold text-[#2dbb99] opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition">
                            Open <ArrowRight size={10} />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Compact Speech Bubble + Floating AI Mascot */}
      <div className="relative z-40 flex items-end gap-2.5">
        {!bubbleDismissed && !listOpen && (
          <div className="relative bg-white border border-[#DFE1E6] rounded-[14px] rounded-br-[4px] shadow-[0_10px_28px_rgba(9,30,66,0.18)] px-3 sm:px-4 py-2.5 sm:py-3 w-[205px] sm:w-[250px] animate-hnw-fade-in">
            <button
              type="button"
              onClick={() => setBubbleDismissed(true)}
              title="Dismiss"
              aria-label="Dismiss assistant bubble"
              className="absolute top-2 right-2 p-0.5 rounded-full hover:bg-[#EBECF0] text-[#6B778C] cursor-pointer"
            >
              <X size={12} />
            </button>

            <div className="text-[12.5px] font-bold text-[#172B4D] leading-snug pr-4">
              {greeting}, {firstName}!
            </div>
            <div className="text-[11.5px] text-[#5E6C84] mt-0.5 leading-snug">
              {unreadCount > 0 ? (
                <>
                  You have <span className="font-bold text-[#2dbb99]">{unreadCount}</span>{' '}
                  {unreadCount === 1 ? 'update' : 'updates'}
                </>
              ) : (
                "You're all good for now."
              )}
            </div>

            {latestUnread && (
              <div className="mt-1.5 px-2 py-1 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] text-[11px] text-[#42526E] truncate">
                {latestUnread.message}
              </div>
            )}

            <div className="flex items-center gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => setListOpen(true)}
                className="px-2.5 py-1 rounded-[5px] text-[11.5px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white cursor-pointer transition"
              >
                {unreadCount > 0 ? 'View updates' : 'Open'}
              </button>
              <button
                type="button"
                onClick={() => setBubbleDismissed(true)}
                className="px-2.5 py-1 rounded-[5px] text-[11.5px] font-medium bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#42526E] cursor-pointer transition"
              >
                Not now
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleBotClick}
          title={
            unreadCount > 0
              ? `${greeting}, ${firstName} — ${unreadCount} update${unreadCount === 1 ? '' : 's'}`
              : `${greeting}, ${firstName} — You're all good for now`
          }
          aria-label="Open HNW AI Assistant notifications"
          className="relative cursor-pointer focus:outline-none"
        >
          <AiCompanionBot hasUpdates={unreadCount > 0} />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#DE350B] text-white text-[11px] font-bold flex items-center justify-center shadow ring-2 ring-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
