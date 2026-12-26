import { Bookmark as BookmarkIcon } from 'lucide-react';

interface EmptyLibraryStateProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

export function EmptyLibraryState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyLibraryStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-[#CFD5E0] dark:border-white/15 bg-white dark:bg-[#12151C] px-6 py-14 text-center">
      <BookmarkIcon
        className="w-7 h-7 mx-auto text-[#6B7585] dark:text-[#768092] mb-3"
        aria-hidden="true"
      />
      <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="btn-press mt-5 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
      >
        {actionLabel}
      </button>
    </div>
  );
}
