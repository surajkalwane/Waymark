import { Download, Smartphone, CheckCircle2, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'settings';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (variant === 'header') {
    if (isInstalled) return null;

    if (isInstallable) {
      return (
        <button
          type="button"
          onClick={() => void install()}
          aria-label="Install Waymark app"
          title="Install Waymark for offline desktop/mobile use"
          className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:border-[#CFD5E0] dark:hover:border-white/20 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
          <span className="hidden md:inline">Install app</span>
        </button>
      );
    }

    if (isIOS) {
      return (
        <>
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            aria-label="Install Waymark on iOS"
            className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
            <span className="hidden sm:inline">Install</span>
          </button>
          <IOSInstallModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
        </>
      );
    }

    return null;
  }

  // Settings variant
  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        Installed on this device
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="btn-press inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4]"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Install Waymark app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
          Install on iPhone / iPad
        </button>
        <IOSInstallModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
      </>
    );
  }

  return (
    <p className="text-xs text-[#6B7585] dark:text-[#768092]">
      Open your browser menu or address-bar install icon to install Waymark as a standalone desktop or mobile app.
    </p>
  );
}

function IOSInstallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id="ios-install-title"
            className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]"
          >
            Install Waymark on iPhone or iPad
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="p-1 rounded-lg text-[#6B7585] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <ol className="space-y-2 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed list-decimal list-inside">
          <li>
            Tap the <strong className="text-[#11141A] dark:text-[#F2F4F8]">Share</strong> button in Safari&apos;s toolbar.
          </li>
          <li>
            Scroll down and tap <strong className="text-[#11141A] dark:text-[#F2F4F8]">Add to Home Screen</strong>.
          </li>
          <li>
            Tap <strong className="text-[#11141A] dark:text-[#F2F4F8]">Add</strong> to launch Waymark offline anytime.
          </li>
        </ol>
        <button
          type="button"
          onClick={onClose}
          className="btn-press w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
