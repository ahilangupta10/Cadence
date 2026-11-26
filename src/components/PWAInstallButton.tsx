import { useEffect, useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-[#2A303A] bg-[#191C21] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Smartphone className="h-4 w-4 shrink-0 text-[#52F29D]" aria-hidden="true" />
          <p className="text-xs text-[#A0AAB8]">
            <span className="font-medium text-[#F4F6F8]">Install Striv on Android</span>
            <span aria-hidden="true"> · </span>
            <span>Add to your phone or tablet home screen for standalone offline use.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-[#2563EB] bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 sm:self-auto cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Install App</span>
        </button>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-[#2A303A] bg-[#191C21] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="pwa-install-title" className="font-display text-base font-semibold text-[#F4F6F8]">
                  {isIOS ? 'Install on iPhone or iPad' : 'Install on Android Phone or Tablet'}
                </h2>
                <p className="mt-1 text-xs text-[#A0AAB8]">
                  {isIOS
                    ? 'Add Striv to your home screen via Safari.'
                    : 'Install Striv as a standalone Android app from Chrome.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1 text-[#A0AAB8] hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[#A0AAB8] leading-relaxed">
                <li>
                  Open this page in <strong className="font-medium text-[#F4F6F8]">Safari</strong>.
                </li>
                <li>
                  Tap the <strong className="font-medium text-[#F4F6F8]">Share</strong> button in the browser toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="font-medium text-[#F4F6F8]">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-3">
                {isInIframe && (
                  <p className="rounded-lg border border-[#2A303A] bg-[#20242B] px-3.5 py-2.5 text-xs text-[#A0AAB8] leading-relaxed">
                    You are currently viewing inside an embedded preview frame. Open the app URL directly in Chrome on your Android phone or tablet to trigger the native install prompt.
                  </p>
                )}
                <ol className="list-decimal space-y-2 pl-5 text-sm text-[#A0AAB8] leading-relaxed">
                  <li>
                    Open this app URL in <strong className="font-medium text-[#F4F6F8]">Google Chrome</strong> on your Android phone or tablet.
                  </li>
                  <li>
                    Tap <strong className="font-medium text-[#F4F6F8]">Install App</strong> at the top of the page, or tap Chrome&apos;s <strong className="font-medium text-[#F4F6F8]">⋮</strong> menu.
                  </li>
                  <li>
                    Select <strong className="font-medium text-[#F4F6F8]">Install app</strong> (or <strong className="font-medium text-[#F4F6F8]">Add to Home screen</strong>) to download it to your device.
                  </li>
                </ol>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2A303A] bg-[#121417] px-3 py-2">
                  <span className="truncate font-mono text-xs text-[#A0AAB8]">
                    {typeof window !== 'undefined' ? window.location.origin : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-1 rounded-md bg-[#20242B] border border-[#2A303A] px-2.5 py-1 text-xs font-medium text-[#F4F6F8] hover:bg-[#2A303A] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3 w-3 text-[#52F29D]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
