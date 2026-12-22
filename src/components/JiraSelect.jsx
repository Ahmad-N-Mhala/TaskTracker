import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search } from 'lucide-react';

/**
 * Universal Jira-style portal dropdown replacing native <select> elements.
 * options: Array<{ value: string | number, label: string, render?: () => React.ReactNode }>
 */
export default function JiraSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  className = '',
  menuWidth = 220,
  disabled = false,
  searchable = false,
  multiple = false,
  renderTrigger,
  align = 'left',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 0, width: menuWidth });
  const btnRef = useRef(null);

  const selectedArray = useMemo(
    () => (multiple ? (Array.isArray(value) ? value.map(String) : []) : []),
    [multiple, value]
  );

  const selectedOption = useMemo(() => {
    if (multiple) {
      return options.filter((o) => selectedArray.includes(String(o.value)));
    }
    return options.find((o) => String(o.value) === String(value ?? '')) || null;
  }, [multiple, options, value, selectedArray]);

  const filteredOptions = useMemo(() => {
    if ((!searchable && options.length <= 7) || !query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter((o) => String(o.label).toLowerCase().includes(q));
  }, [options, searchable, query]);

  const updatePos = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const w = Math.max(menuWidth, rect.width);
    const estHeight = Math.min(310, options.length * 36 + (searchable || options.length > 7 ? 44 : 16) + (multiple ? 32 : 0));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < estHeight && rect.top > estHeight ? rect.top - estHeight - 4 : rect.bottom + 4;
    let left = align === 'right' ? rect.right - w : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    setCoords({ top, left, width: w });
  };

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    updatePos();
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = (e) => {
      if (e.target?.closest?.('[data-jira-select-menu="true"]')) return;
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, options.length]);

  const toggleMultiOption = (optVal) => {
    const strVal = String(optVal);
    const exists = selectedArray.includes(strVal);
    const next = exists
      ? (Array.isArray(value) ? value : []).filter((v) => String(v) !== strVal)
      : [...(Array.isArray(value) ? value : []), optVal];
    onChange(next);
  };

  const renderTriggerContent = () => {
    if (renderTrigger) return renderTrigger(selectedOption);
    if (multiple) {
      if (selectedOption.length === 0) {
        return <span className="text-[#42526E]">{placeholder}</span>;
      }
      if (selectedOption.length === 1) {
        const one = selectedOption[0];
        return one.render ? one.render() : <span className="truncate">{one.label}</span>;
      }
      return (
        <span
          className="inline-flex items-center gap-1.5 truncate text-[#2dbb99] font-medium"
          title={selectedOption.map((o) => o.label).join(', ')}
        >
          <span className="truncate">{selectedOption[0].label}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-[#E6F8F3] text-[#1E8A70] text-[10.5px] font-bold shrink-0">
            +{selectedOption.length - 1}
          </span>
        </span>
      );
    }
    if (selectedOption) {
      return selectedOption.render ? selectedOption.render() : <span>{selectedOption.label}</span>;
    }
    return <span className="text-[#6B778C]">{placeholder}</span>;
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) setOpen((v) => !v);
        }}
        className={`inline-flex items-center justify-between gap-2 text-left rounded-[4px] border border-[#DFE1E6] bg-white hover:border-[#A8E6D6] transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      >
        <div className="min-w-0 flex-1 truncate flex items-center gap-1.5">
          {renderTriggerContent()}
        </div>
        <ChevronDown size={13} className="text-[#5E6C84] shrink-0" />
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
              data-jira-select-menu="true"
              style={{ top: coords.top, left: coords.left, width: coords.width }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[100] bg-white border border-[#DFE1E6] rounded-[8px] shadow-[0_8px_24px_rgba(9,30,66,0.16)] py-1.5 overflow-hidden"
            >
              {(searchable || options.length > 7) && (
                <div className="px-2 pb-1.5 mb-1 border-b border-[#EBECF0]">
                  <div className="relative">
                    <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#6B778C]" />
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search..."
                      className="w-full h-7 pl-7 pr-2 text-[12px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                    />
                  </div>
                </div>
              )}

              {multiple && options.length > 0 && (
                <div className="px-3 py-1 mb-1 border-b border-[#EBECF0] flex items-center justify-between text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onChange(options.map((o) => o.value))}
                    className="text-[#2dbb99] hover:underline cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange([])}
                    className="text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
                  >
                    Clear ({selectedArray.length})
                  </button>
                </div>
              )}

              <div className="max-h-60 overflow-y-auto">
                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-3 text-[12px] text-[#6B778C] text-center">No options</div>
                ) : (
                  filteredOptions.map((opt) => {
                    const isSelected = multiple
                      ? selectedArray.includes(String(opt.value))
                      : String(opt.value) === String(value ?? '');
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => {
                          if (multiple) {
                            toggleMultiOption(opt.value);
                          } else {
                            setOpen(false);
                            if (String(opt.value) !== String(value ?? '')) {
                              onChange(opt.value);
                            }
                          }
                        }}
                        className={`w-full px-3 py-2 text-left text-[13px] flex items-center justify-between gap-2 transition cursor-pointer border-l-2 ${
                          isSelected
                            ? 'bg-[#F4F5F7] border-[#2dbb99] font-medium text-[#172B4D]'
                            : 'border-transparent hover:bg-[#F4F5F7] hover:border-[#2dbb99] text-[#172B4D]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 truncate flex items-center gap-2">
                          {multiple && (
                            <span
                              className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#2dbb99] border-[#2dbb99] text-white'
                                  : 'bg-white border-[#C1C7D0]'
                              }`}
                            >
                              {isSelected && <Check size={11} strokeWidth={3} />}
                            </span>
                          )}
                          {opt.render ? opt.render() : <span className="truncate">{opt.label}</span>}
                        </div>
                        {!multiple && isSelected && (
                          <Check size={13} className="text-[#2dbb99] shrink-0" strokeWidth={2.5} />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
