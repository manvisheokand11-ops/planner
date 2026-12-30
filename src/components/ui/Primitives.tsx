import React from 'react';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { PLATFORMS } from '../../lib/platforms';
import type { SocialPlatform } from '../../types';

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'neutral' | 'beige' | 'sage' | 'blush' | 'error';
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => {
  const styles: Record<string, string> = {
    neutral: 'bg-[#EAE1D2] text-[#81766B] border-[#D8CCBB]',
    beige: 'bg-[#EAE1D2] text-[#49372F] border-[#D8CCBB]',
    sage: 'bg-[#E7ECE4] text-[#465740] border-[#C8D3C2]',
    blush: 'bg-[#F3E4DB] text-[#7D4E38] border-[#DFC4B6]',
    error: 'bg-[#F5E4E1] text-[#8A3B31] border-[#DFBFB9]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const PlatformPill: React.FC<{ platform: SocialPlatform; compact?: boolean }> = ({
  platform,
  compact = false,
}) => {
  const meta = PLATFORMS[platform];
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#EAE1D2] border border-[#D8CCBB] text-[11px] font-medium text-[#302720]">
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.mutedDot }}
      />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
};

export const DemoNoticeBanner: React.FC<{
  title?: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title = 'Demonstration Data', description, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#EAE1D2]/75 border border-[#D8CCBB] text-xs text-[#302720]">
    <div className="flex items-start sm:items-center gap-2.5">
      <Info className="w-4 h-4 text-[#806451] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.7} />
      <div>
        <span className="font-semibold text-[#302720]">{title}: </span>
        <span>{description}</span>
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
    <div>
      <div className="flex items-center gap-2.5 flex-wrap">
        <h2 className="text-2xl font-semibold text-[#302720] tracking-tight">{title}</h2>
        {badge}
      </div>
      {subtitle && <p className="text-xs sm:text-[13px] text-[#81766B] mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="sf-card p-10 flex flex-col items-center justify-center text-center">
    <div className="w-11 h-11 rounded-full bg-[#EAE1D2] border border-[#D8CCBB] flex items-center justify-center text-[#806451] mb-4">
      {icon}
    </div>
    <h3 className="text-base font-medium text-[#302720] mb-1.5">{title}</h3>
    <p className="text-sm text-[#81766B] max-w-md mb-5">{description}</p>
    {action}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#302720]/40 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} bg-[#FFFDF7] border border-[#D8CCBB] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="px-6 py-4 border-b border-[#D8CCBB] flex items-start justify-between gap-4 bg-[#EAE1D2]/60">
          <div>
            <h2 className="text-base font-semibold text-[#302720]">{title}</h2>
            {subtitle && <p className="text-xs text-[#81766B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const SubNavBar: React.FC<{
  items: { label: string; active: boolean; onClick: () => void }[];
}> = ({ items }) => (
  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#D8CCBB]">
    {items.map((item) => (
      <button
        key={item.label}
        type="button"
        onClick={item.onClick}
        className={`px-3.5 py-2 rounded-t-lg text-xs font-medium whitespace-nowrap transition-colors ${
          item.active
            ? 'bg-[#EAE1D2] text-[#302720] border-b-2 border-[#49372F]'
            : 'text-[#81766B] hover:text-[#302720] hover:bg-[#EAE1D2]/50'
        }`}
      >
        {item.label}
      </button>
    ))}
  </div>
);

export const ConfirmModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
}) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
    <div className="space-y-4">
      <p className="text-xs text-[#81766B] leading-relaxed">{description}</p>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="sf-btn-secondary px-3.5 py-2 text-xs">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors ${
            destructive
              ? 'bg-[#9E4738] hover:bg-[#83382B] text-[#FFFDF7]'
              : 'sf-btn-primary'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </Modal>
);

export const ToastContainer: React.FC<{
  toasts: { id: string; title: string; description?: string; variant: 'success' | 'info' | 'error' }[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const icon =
          t.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#82947B] shrink-0" />
          ) : t.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#9E4738] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#806451] shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto bg-[#FFFDF7] border border-[#D8CCBB] rounded-xl px-4 py-3 shadow-lg flex items-start gap-3"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#302720]">{t.title}</p>
              {t.description && <p className="text-xs text-[#81766B] mt-0.5">{t.description}</p>}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-[#81766B] hover:text-[#302720] p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
