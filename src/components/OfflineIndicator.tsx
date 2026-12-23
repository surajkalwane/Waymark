import { RefreshCw, WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing?: boolean;
}

export function OfflineIndicator({
  isOnline,
  pendingCount,
  isSyncing = false,
}: OfflineIndicatorProps) {
  if (isOnline && !isSyncing) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="shrink-0 flex items-center justify-center gap-2 border-b border-amber-500/25 bg-amber-500/10 dark:bg-amber-500/10 px-4 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200"
      >
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
        </span>
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Offline mode — local library active
          {pendingCount > 0 ? ` · ${pendingCount} queued to sync` : ''}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="shrink-0 flex items-center justify-center gap-2 border-b border-[#2553D6]/20 dark:border-[#4F7DF3]/25 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.12] px-4 py-1.5 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA]"
    >
      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
      <span>
        Syncing {pendingCount} offline {pendingCount === 1 ? 'link' : 'links'}...
      </span>
    </div>
  );
}
