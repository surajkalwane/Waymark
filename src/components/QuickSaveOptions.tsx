import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';

interface QuickSaveOptionsProps {
  resetKey: number;
  quickNote: string;
  onQuickNoteChange: (value: string) => void;
  selectedTags: string[];
  onSelectedTagsChange: (tags: string[]) => void;
  availableTags: string[];
}

export function QuickSaveOptions({
  resetKey,
  quickNote,
  onQuickNoteChange,
  selectedTags,
  onSelectedTagsChange,
  availableTags,
}: QuickSaveOptionsProps) {
  const [customTagInput, setCustomTagInput] = useState('');

  useEffect(() => {
    setCustomTagInput('');
  }, [resetKey]);
  const maxTagsReached = selectedTags.length >= 10;

  const toggleTag = (tag: string) => {
    const exists = selectedTags.some((item) => item.toLowerCase() === tag.toLowerCase());
    if (exists) {
      onSelectedTagsChange(selectedTags.filter((item) => item.toLowerCase() !== tag.toLowerCase()));
    } else if (!maxTagsReached) {
      onSelectedTagsChange([...selectedTags, tag]);
    }
  };

  const addCustomTag = () => {
    if (maxTagsReached) return;
    const cleaned = customTagInput.trim().replace(/\\s+/g, ' ').slice(0, 36);
    if (!cleaned) return;
    if (!selectedTags.some((tag) => tag.toLowerCase() === cleaned.toLowerCase())) {
      onSelectedTagsChange([...selectedTags, cleaned].slice(0, 10));
    }
    setCustomTagInput('');
  };

  return (
    <div className="mt-4 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label
          htmlFor="quick-note-input"
          className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5"
        >
          Quick note (optional)
        </label>
        <textarea
          id="quick-note-input"
          rows={2}
          value={quickNote}
          onChange={(e) => onQuickNoteChange(e.target.value)}
          placeholder="Why are you saving this link?"
          className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-2 text-xs text-[#11141A] dark:text-[#F2F4F8] leading-relaxed resize-none"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="quick-tag-input"
            className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]"
          >
            Quick tags (optional)
          </label>
          {maxTagsReached && (
            <span className="text-[11px] text-[#6B7585] dark:text-[#768092]">
              10 tag limit reached
            </span>
          )}
        </div>
        <div className="flex gap-1.5">
          <input
            id="quick-tag-input"
            type="text"
            disabled={maxTagsReached}
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomTag();
              }
            }}
            placeholder={maxTagsReached ? 'Remove a tag to add another' : 'Type a tag and press Enter'}
            className="flex-1 min-w-0 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8] disabled:opacity-60"
          />
          <button
            type="button"
            onClick={addCustomTag}
            disabled={maxTagsReached || !customTagInput.trim()}
            title={
              maxTagsReached
                ? 'Up to 10 tags can be attached at save time.'
                : !customTagInput.trim()
                ? 'Type a tag name first.'
                : undefined
            }
            className="btn-press inline-flex items-center gap-1 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Add
          </button>
        </div>

        {selectedTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md border border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 px-2 py-0.5 text-xs text-[#2553D6] dark:text-[#84A5FA]"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-label={`Remove selected tag ${tag}`}
                  className="hover:text-rose-500"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        {availableTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {availableTags.slice(0, 8).map((tag) => {
              const isPicked = selectedTags.some((item) => item.toLowerCase() === tag.toLowerCase());
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={!isPicked && maxTagsReached}
                  onClick={() => toggleTag(tag)}
                  aria-pressed={isPicked}
                  className={`btn-press rounded-md px-2 py-0.5 text-[11px] border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                    isPicked
                      ? 'border-[#2553D6] dark:border-[#4F7DF3] bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 text-[#2553D6] dark:text-[#84A5FA]'
                      : 'border-[#E5E8EE] dark:border-white/10 text-[#525C6B] dark:text-[#9DA5B4] hover:border-[#CFD5E0] dark:hover:border-white/20'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
