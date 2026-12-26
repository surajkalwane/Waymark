import {
  BookOpen,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Bookmark } from '../types/bookmark';

interface BookmarkCardActionMenuProps {
  bookmark: Bookmark;
  safeHref: string;
  isReanalyzing: boolean;
  onOpenExternal: (bookmark: Bookmark) => void;
  onOpenReader?: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onReanalyze: (bookmark: Bookmark) => void;
  onCopyUrl: (url: string) => void;
  onDelete: (bookmark: Bookmark) => void;
}

export function BookmarkCardActionMenu({
  bookmark,
  safeHref,
  isReanalyzing,
  onOpenExternal,
  onOpenReader,
  onEdit,
  onReanalyze,
  onCopyUrl,
  onDelete,
}: BookmarkCardActionMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const closeAndRun = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={`More actions for ${bookmark.title}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn-press p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 bottom-full mb-1.5 z-30 w-56 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] p-1.5 shadow-xl"
        >
          {onOpenReader && (
            <button
              type="button"
              role="menuitem"
              onClick={() => closeAndRun(() => onOpenReader(bookmark))}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
              Reader view &amp; highlights
            </button>
          )}
          <a
            href={safeHref}
            role="menuitem"
            target={safeHref === '#' ? undefined : '_blank'}
            rel={safeHref === '#' ? undefined : 'noopener noreferrer'}
            onClick={(event) => {
              if (safeHref === '#') {
                event.preventDefault();
                return;
              }
              closeAndRun(() => onOpenExternal(bookmark));
            }}
            aria-disabled={safeHref === '#' ? true : undefined}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 ${
              safeHref === '#' ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
            Open in new tab
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => onEdit(bookmark))}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
            Edit details &amp; notes
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => onReanalyze(bookmark))}
            disabled={isReanalyzing}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 text-[#6B7585] dark:text-[#768092] ${isReanalyzing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isReanalyzing ? 'Analyzing...' : 'Re-analyze with AI'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => onCopyUrl(bookmark.url))}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Copy className="w-3.5 h-3.5 shrink-0 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
            Copy URL
          </button>
          <div className="my-1 border-t border-[#E5E8EE] dark:border-white/[0.08]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => onDelete(bookmark))}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Delete bookmark
          </button>
        </div>
      )}
    </div>
  );
}
