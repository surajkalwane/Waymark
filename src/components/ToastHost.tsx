import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
            ? AlertCircle
            : Info;
        const iconColor =
          toast.tone === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : toast.tone === 'error'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-[#2553D6] dark:text-[#4F7DF3]';

        return (
          <div
            key={toast.id}
            className="toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] px-4 py-3 shadow-lg shadow-black/10 dark:shadow-black/40"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="btn-press -mr-1 -mt-1 p-1.5 rounded-lg text-[#6B7585] hover:text-[#11141A] dark:text-[#768092] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
