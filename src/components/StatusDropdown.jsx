import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { STATUSES, STATUS_MAP } from '../constants/jira';

const BORDER_MAP = {
  TODO: 'border-[#C1C7D0]',
  IN_PROGRESS: 'border-[#45CCA9]/60',
  IN_REVIEW: 'border-[#998DD9]/60',
  PENDING_APPROVAL: 'border-[#FFAB00]/60',
  DONE: 'border-[#57D9A3]/70',
};

export default function StatusDropdown({ value, onChange, size = 'sm' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);

  const current = STATUS_MAP[value] || STATUS_MAP.TODO;

  const updatePos = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const menuHeight = 190;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < menuHeight ? rect.top - menuHeight - 4 : rect.bottom + 4;
    const left = Math.min(rect.left, window.innerWidth - 210);
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = () => setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-1.5 rounded-[4px] border font-bold tracking-wide transition cursor-pointer ${
          size === 'md' ? 'px-3 py-1.5 text-[12px]' : 'px-2 py-1 text-[11px]'
        } ${current.bg} ${current.text} ${BORDER_MAP[current.id] || 'border-[#DFE1E6]'} hover:brightness-95`}
      >
        <span>{current.label}</span>
        <ChevronDown size={size === 'md' ? 13 : 12} strokeWidth={2.5} />
      </button>

      {open &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[90]"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              style={{ top: coords.top, left: coords.left }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[100] w-52 bg-white border border-[#DFE1E6] rounded-[8px] shadow-[0_8px_24px_rgba(9,30,66,0.16)] py-1.5"
            >
              {STATUSES.filter((s) => !s.systemOnly).map((s) => {
                const isSelected = s.id === current.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      if (s.id !== value) onChange(s.id);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer border-l-2 ${
                      isSelected
                        ? 'bg-[#F4F5F7] border-[#2dbb99]'
                        : 'border-transparent hover:bg-[#F4F5F7] hover:border-[#2dbb99]'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[11px] font-bold tracking-wide ${
                        s.bg
                      } ${s.text} ${BORDER_MAP[s.id] || 'border-[#DFE1E6]'}`}
                    >
                      {s.label}
                    </span>
                    {isSelected && <Check size={13} className="text-[#2dbb99]" strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
