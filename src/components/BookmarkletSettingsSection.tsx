import { useEffect, useMemo, useRef } from 'react';
import { BookmarkPlus, Copy } from 'lucide-react';
import { buildBookmarkletHref } from '../utils/captureUtils';

interface BookmarkletSettingsSectionProps {
  onCopyText?: (text: string, label?: string) => void;
}

export function BookmarkletSettingsSection({
  onCopyText,
}: BookmarkletSettingsSectionProps) {
  const bookmarkletLinkRef = useRef<HTMLAnchorElement>(null);
  const bookmarkletHref = useMemo(
    () =>
      buildBookmarkletHref(
        typeof window !== 'undefined' ? window.location.origin : 'https://waymark.app'
      ),
    []
  );

  useEffect(() => {
    bookmarkletLinkRef.current?.setAttribute('href', bookmarkletHref);
  }, [bookmarkletHref]);

  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
          Browser bookmarklet
        </h3>
        <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
          Drag this link to your browser bookmarks bar to save any webpage in one click, or copy the bookmarklet code into a manual browser bookmark.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <a
          ref={bookmarkletLinkRef}
          onClick={(event) => {
            event.preventDefault();
            onCopyText?.(
              bookmarkletHref,
              'Bookmarklet copied — drag it to your bookmarks bar or paste as a bookmark URL'
            );
          }}
          onDragStart={(event) => {
            event.dataTransfer.setData('text/uri-list', bookmarkletHref);
            event.dataTransfer.setData('text/plain', bookmarkletHref);
          }}
          className="btn-press inline-flex items-center gap-2 rounded-xl border border-dashed border-[#2553D6]/50 dark:border-[#4F7DF3]/50 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2 text-xs font-semibold text-[#2553D6] dark:text-[#84A5FA] cursor-grab active:cursor-grabbing"
        >
          <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
          Save to Waymark
        </a>

        <button
          type="button"
          onClick={() => onCopyText?.(bookmarkletHref, 'Bookmarklet code copied')}
          className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          Copy bookmarklet
        </button>
      </div>
    </section>
  );
}
