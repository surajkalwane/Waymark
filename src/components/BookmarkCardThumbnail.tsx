import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Bookmark } from '../types/bookmark';

interface BookmarkCardThumbnailProps {
  bookmark: Bookmark;
  fallbackIcon: LucideIcon;
  imageClassName: string;
}

export function BookmarkCardThumbnail({
  bookmark,
  fallbackIcon: Icon,
  imageClassName,
}: BookmarkCardThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [bookmark.thumbnail]);

  if (bookmark.thumbnail && !imgFailed) {
    return (
      <img
        src={bookmark.thumbnail}
        alt={bookmark.title}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={imageClassName}
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#EEF1F6] dark:bg-[#171B24] text-[#6B7585] dark:text-[#768092] px-4 text-center">
      <Icon className="w-5 h-5 opacity-70" aria-hidden="true" />
      <span className="text-xs font-mono truncate max-w-full">{bookmark.domain}</span>
    </div>
  );
}
