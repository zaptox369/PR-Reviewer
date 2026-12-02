import React from 'react';
import { CheckCircle2, Flame, ShieldCheck, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'mint' | 'ember' | 'ultra' | 'ice';
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? 'mint';
        const toneStyles = {
          mint: 'border-mint/40 bg-ink-card/95 text-white',
          ember: 'border-ember/40 bg-ink-card/95 text-white',
          ultra: 'border-ultra/50 bg-ink-card/95 text-white',
          ice: 'border-line-bright bg-ink-card/95 text-white',
        }[tone];

        const Icon =
          tone === 'mint'
            ? CheckCircle2
            : tone === 'ember'
            ? Flame
            : tone === 'ultra'
            ? ShieldCheck
            : Info;

        const iconColor =
          tone === 'mint'
            ? 'text-mint'
            : tone === 'ember'
            ? 'text-ember'
            : tone === 'ultra'
            ? 'text-ultra'
            : 'text-ice';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto slide-up rounded-xl border px-3.5 py-2.5 shadow-card backdrop-blur-xl flex items-center justify-between gap-3 text-xs ${toneStyles}`}
            role="status"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon size={15} className={`${iconColor} shrink-0`} />
              <span className="font-medium leading-snug">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded-full text-ice/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
