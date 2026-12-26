import { useState } from 'react';
import { Plus, X } from 'lucide-react';

interface BookmarkTagEditorProps {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
}

export function BookmarkTagEditor({
  tags,
  onTagsChange,
}: BookmarkTagEditorProps) {
  const [newTag, setNewTag] = useState('');

  const handleAddTag = () => {
    const cleaned = newTag.trim().replace(/\s+/g, ' ').slice(0, 36);
    if (!cleaned) return;
    if (tags.some((tag) => tag.toLowerCase() === cleaned.toLowerCase())) {
      setNewTag('');
      return;
    }
    onTagsChange([...tags, cleaned].slice(0, 12));
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onTagsChange(tags.filter((tag) => tag !== tagToRemove));
  };

  return (
    <div>
      <label htmlFor="bm-new-tag" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
        Topic tags
      </label>
      <div className="flex gap-2">
        <input
          id="bm-new-tag"
          type="text"
          value={newTag}
          onChange={(event) => setNewTag(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAddTag();
            }
          }}
          placeholder="Add a tag (e.g. Python, Design)"
          className="flex-1 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
        />
        <button
          type="button"
          onClick={handleAddTag}
          disabled={!newTag.trim()}
          title={!newTag.trim() ? 'Type a tag name before clicking Add.' : undefined}
          className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add tag
        </button>
      </div>
      {tags.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] px-2.5 py-1 text-xs text-[#11141A] dark:text-[#F2F4F8]"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="text-[#6B7585] hover:text-rose-500 transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-[#6B7585] dark:text-[#768092]">
          No tags assigned yet. Add a few keywords to improve discovery.
        </p>
      )}
    </div>
  );
}
