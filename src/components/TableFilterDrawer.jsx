import React, { useEffect } from 'react';
import { SlidersHorizontal, X, RotateCcw } from 'lucide-react';

export function FilterButton({ activeCount = 0, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 px-3 rounded-[4px] text-[12.5px] font-medium border flex items-center gap-1.5 transition cursor-pointer ${
        activeCount > 0
          ? 'bg-[#E9F2FF] text-[#0052CC] border-[#B3D4FF]'
          : 'bg-white text-[#42526E] border-[#DFE1E6] hover:bg-[#F4F5F7]'
      }`}
    >
      <SlidersHorizontal size={13} />
      <span>Filters</span>
      {activeCount > 0 && (
        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0052CC] text-white text-[10.5px] font-bold flex items-center justify-center">
          {activeCount}
        </span>
      )}
    </button>
  );
}

export default function TableFilterDrawer({
  open,
  onClose,
  title = 'Table Filters',
  activeCount = 0,
  onReset,
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#091E42]/30 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Right Sidebar */}
      <aside className="relative z-10 w-80 sm:w-96 max-w-full h-full bg-white border-l border-[#DFE1E6] shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#DFE1E6] flex items-center justify-between bg-[#FAFBFC]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-[#0052CC]" />
            <h3 className="text-[15px] font-semibold text-[#172B4D]">{title}</h3>
            {activeCount > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E9F2FF] text-[#0747A6]">
                {activeCount} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

        <div className="px-5 py-3.5 border-t border-[#DFE1E6] bg-[#FAFBFC] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-1.5 rounded-[4px] text-[12.5px] font-medium text-[#42526E] hover:bg-[#EBECF0] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer"
          >
            Apply
          </button>
        </div>
      </aside>
    </div>
  );
}
