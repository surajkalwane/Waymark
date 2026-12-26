import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface OfflineAccessSectionProps {
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncingOffline: boolean;
  onSyncPendingOffline?: () => void;
}

export function OfflineAccessSection({
  isOnline,
  pendingSyncCount,
  isSyncingOffline,
  onSyncPendingOffline,
}: OfflineAccessSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Offline access &amp; app install
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
            Waymark caches its interface and stores your entire library locally so reading, search, and bookmarking work offline and sync automatically when online.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
            isOnline
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <PWAInstallButton variant="settings" />
        {pendingSyncCount > 0 && isOnline && onSyncPendingOffline && (
          <button
            type="button"
            disabled={isSyncingOffline}
            onClick={onSyncPendingOffline}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isSyncingOffline
              ? 'Syncing offline links...'
              : `Sync ${pendingSyncCount} offline ${pendingSyncCount === 1 ? 'link' : 'links'}`}
          </button>
        )}
      </div>
    </section>
  );
}
