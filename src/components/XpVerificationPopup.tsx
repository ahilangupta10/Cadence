import { useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { XpPopupNotification } from '../types';
import { BrandLogo } from './BrandLogo';

interface XpVerificationPopupProps {
  notification: XpPopupNotification | null;
  onDismiss: () => void;
}

export function XpVerificationPopup({ notification, onDismiss }: XpVerificationPopupProps) {
  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [notification, onDismiss]);

  if (!notification) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-4 z-50 w-full max-w-sm sm:right-6 sm:top-6"
    >
      <div className="overflow-hidden rounded-xl border border-[#1B5E46] bg-[#0E2C22] shadow-2xl">
        <div className="flex items-start gap-3.5 p-4">
          <BrandLogo size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#52F29D]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Verified · +{notification.xpEarned} XP Earned</span>
            </div>
            <p className="mt-1 text-sm font-medium text-[#F4F6F8] leading-snug">
              {notification.userName} got{' '}
              <span className="font-mono font-semibold text-[#52F29D] tabular-nums">
                {notification.xpEarned} XP
              </span>{' '}
              by completing{' '}
              <span className="font-semibold text-white">&ldquo;{notification.itemTitle}&rdquo;</span>
            </p>
            <p className="mt-1 font-mono text-xs text-[#A0AAB8] tabular-nums">
              Level {notification.level} · {notification.totalXp.toLocaleString()} total XP
            </p>
          </div>
        </div>
        <div className="h-1 w-full bg-[#121417]">
          <div
            key={notification.id}
            className="h-full w-full bg-[#52F29D] animate-toast-progress"
          />
        </div>
      </div>
    </div>
  );
}
