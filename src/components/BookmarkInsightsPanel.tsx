import type { Bookmark } from '../types/bookmark';

interface BookmarkInsightsPanelProps {
  bookmark: Bookmark;
}

export function BookmarkInsightsPanel({ bookmark }: BookmarkInsightsPanelProps) {
  if (
    bookmark.keyTakeaways.length === 0 &&
    bookmark.suggestedSearchPhrases.length === 0
  ) {
    return null;
  }

  return (
    <div className="pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08] space-y-4">
      {bookmark.keyTakeaways.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8] mb-2">
            Key takeaways
          </h3>
          <ul className="space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] list-disc pl-4 leading-relaxed">
            {bookmark.keyTakeaways.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        </div>
      )}

      {bookmark.suggestedSearchPhrases.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
            Ways to rediscover this link
          </h3>
          <p className="text-xs text-[#6B7585] dark:text-[#768092] leading-relaxed">
            {bookmark.suggestedSearchPhrases.map((phrase) => `“${phrase}”`).join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}
