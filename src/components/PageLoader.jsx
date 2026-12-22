import React from 'react';

export function TopProgressBar({ active }) {
  if (!active) return null;
  return (
    <div className="fixed top-0 left-0 right-0 z-[120] h-[2.5px] bg-transparent pointer-events-none overflow-hidden">
      <div className="h-full bg-gradient-to-r from-[#0052CC] via-[#4C9AFF] to-[#E11D48] animate-hnw-topbar shadow-[0_0_8px_rgba(0,82,204,0.5)]" />
    </div>
  );
}

export default function PageLoader({
  label = 'Loading...',
  fullScreen = false,
  compact = false,
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center ${
        fullScreen
          ? 'h-screen w-screen bg-[#FAFBFC]'
          : compact
          ? 'py-8'
          : 'py-16 min-h-[260px]'
      }`}
    >
      <div className="relative flex items-center justify-center mb-4">
        {/* Outer subtle pulse */}
        <span className="absolute w-16 h-16 rounded-full bg-[#0052CC]/5 animate-ping" />
        {/* Dual-accent spinning orbital ring */}
        <div
          className="w-14 h-14 rounded-full border-[2.5px] border-[#EBECF0] border-t-[#0052CC] border-r-[#E11D48] animate-spin"
          style={{ animationDuration: '0.9s' }}
        />
        {/* Centered HNW Logo */}
        <div className="absolute w-10 h-10 rounded-full bg-white shadow-xs border border-[#EBECF0] flex items-center justify-center p-1.5">
          <img
            src="/hnw-logo.png"
            alt="HNW"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Shimmer progress bar */}
      <div className="w-36 h-1 rounded-full bg-[#EBECF0] overflow-hidden mb-2.5">
        <div className="w-2/5 h-full rounded-full bg-gradient-to-r from-[#0052CC] to-[#E11D48] animate-hnw-shimmer" />
      </div>

      <div className="text-[12.5px] font-medium text-[#5E6C84] tracking-tight">{label}</div>
    </div>
  );
}
