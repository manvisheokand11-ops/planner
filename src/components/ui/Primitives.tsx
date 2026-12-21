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
    neutral: 'bg-[#FAFAFA] text-[#525252] border-[#E5E5E5]',
    beige: 'bg-[#EEEEEE] text-[#333333] border-[#D4D4D4]',
    sage: 'bg-[#EDF3EF] text-[#2F3E34] border-[#D1DBD4]',
    blush: 'bg-[#F4F2ED] text-[#44403C] border-[#DDD8CE]',
    error: 'bg-[#F5ECEC] text-[#991B1B] border-[#E5D0D0]',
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
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F5F5F5] border border-[#E5E5E5] text-[11px] font-medium text-[#171717]">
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
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#EEEEEE]/70 border border-[#D4D4D4] text-xs text-[#171717]">
    <div className="flex items-start sm:items-center gap-2.5">
      <Info className="w-4 h-4 text-[#171717] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.7} />
      <div>
        <span className="font-semibold text-[#171717]">{title}: </span>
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
        <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">{title}</h2>
        {badge}
      </div>
      {subtitle && <p className="text-xs sm:text-[13px] text-[#525252] mt-1">{subtitle}</p>}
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
    <div className="w-11 h-11 rounded-full bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-center text-[#525252] mb-4">
      {icon}
    </div>
    <h3 className="text-base font-medium text-[#171717] mb-1.5">{title}</h3>
    <p className="text-sm text-[#525252] max-w-md mb-5">{description}</p>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171717]/40 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-4 bg-[#F5F5F5]">
          <div>
            <h2 className="text-base font-semibold text-[#171717]">{title}</h2>
            {subtitle && <p className="text-xs text-[#525252] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA] transition-colors"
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
  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E5E5E5]">
    {items.map((item) => (
      <button
        key={item.label}
        type="button"
        onClick={item.onClick}
        className={`px-3.5 py-2 rounded-t-lg text-xs font-medium whitespace-nowrap transition-colors ${
          item.active
            ? 'bg-[#EEEEEE] text-[#171717] border-b-2 border-[#171717]'
            : 'text-[#525252] hover:text-[#171717] hover:bg-[#FAFAFA]'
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
      <p className="text-xs text-[#525252] leading-relaxed">{description}</p>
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
              ? 'bg-[#991B1B] hover:bg-[#991B1B] text-white'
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
            <CheckCircle2 className="w-4 h-4 text-[#5C6F63] shrink-0" />
          ) : t.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#991B1B] shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#171717] shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto bg-[#FFFFFF] border border-[#E5E5E5] rounded-xl px-4 py-3 shadow-lg flex items-start gap-3"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#171717]">{t.title}</p>
              {t.description && <p className="text-xs text-[#525252] mt-0.5">{t.description}</p>}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-[#525252] hover:text-[#171717] p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
