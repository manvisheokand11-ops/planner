import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  CALENDAR_LEGEND_STATUSES,
  POST_STATUS_OPTIONS,
  POST_STATUS_STYLES,
  type PostStatusFilterValue,
} from '../../lib/postStatus';
import type { PostStatus } from '../../types';

export const PostStatusBadge: React.FC<{
  status: PostStatus;
  compact?: boolean;
  className?: string;
}> = ({ status, compact = false, className = '' }) => {
  const style = POST_STATUS_STYLES[status] ?? POST_STATUS_STYLES.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium leading-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${className}`}
      style={{
        backgroundColor: style.bg,
        color: style.text,
      }}
    >
      <span
        className={`${compact ? 'w-1.5 h-1.5' : 'w-2 h-2'} rounded-full shrink-0`}
        style={{ backgroundColor: style.dot }}
      />
      <span>{style.label}</span>
    </span>
  );
};

export const PostStatusFilterDropdown: React.FC<{
  value: PostStatusFilterValue;
  onChange: (value: PostStatusFilterValue) => void;
  className?: string;
}> = ({ value, onChange, className = '' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const current = POST_STATUS_STYLES[value] ?? POST_STATUS_STYLES.all;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="sf-input px-3 py-1.5 text-xs font-medium flex items-center justify-between gap-2 min-w-[146px] transition-colors"
        style={{
          backgroundColor: value === 'all' ? '#FFFDF7' : current.bg,
          color: current.text,
        }}
      >
        <span className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: current.dot }}
          />
          <span>{current.label}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-1.5 w-48 bg-[#FFFDF7] border border-[#D8CCBB] rounded-xl shadow-lg p-1.5 z-40"
        >
          {POST_STATUS_OPTIONS.map((opt) => {
            const st = POST_STATUS_STYLES[opt];
            const selected = value === opt;
            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className="w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors hover:bg-[#EAE1D2]/60"
                style={
                  selected
                    ? { backgroundColor: st.bg, color: st.text, fontWeight: 600 }
                    : { color: '#302720' }
                }
              >
                <span className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.dot }}
                  />
                  <span>{st.label}</span>
                </span>
                {selected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: st.text }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PostStatusLegend: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D8CCBB] text-xs ${className}`}
  >
    <span className="text-[11px] font-medium uppercase tracking-wider text-[#81766B]">
      Status
    </span>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {CALENDAR_LEGEND_STATUSES.map((status) => {
        const st = POST_STATUS_STYLES[status];
        return (
          <div key={status} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: st.dot }}
            />
            <span className="text-xs font-medium text-[#302720]">{st.label}</span>
          </div>
        );
      })}
    </div>
  </div>
);
