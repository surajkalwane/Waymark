import {
  CheckCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';

export interface LibraryBulkActionsProps {
  selectedIds: string[];
  bulkTagInput: string;
  visibleBookmarkIds: string[];
  aiConfigured: boolean;
  onSelectVisible: (ids: string[]) => void;
  onClearSelection: () => void;
  onSynthesizeSelected: () => void;
  onBulkMarkRead: (read: boolean) => void;
  onBulkAddTag: () => void;
  onBulkTagInputChange: (value: string) => void;
  onRequestBulkDelete: () => void;
}

export function LibraryBulkActions({
  selectedIds,
  bulkTagInput,
  visibleBookmarkIds,
  aiConfigured,
  onSelectVisible,
  onClearSelection,
  onSynthesizeSelected,
  onBulkMarkRead,
  onBulkAddTag,
  onBulkTagInputChange,
  onRequestBulkDelete,
}: LibraryBulkActionsProps) {
  return (
    <>
      {selectedIds.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2.5 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
                            {selectedIds.length} selected
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectVisible(visibleBookmarkIds)}
                            className="text-[#2553D6] dark:text-[#84A5FA] hover:underline"
                          >
                            Select visible ({visibleBookmarkIds.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => onClearSelection()}
                            className="text-[#525C6B] dark:text-[#9DA5B4] hover:underline"
                          >
                            Clear
                          </button>
                        </div>
    
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedIds.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSynthesizeSelected();
                              }}
                              disabled={!aiConfigured}
                              title={
                                aiConfigured
                                  ? 'Compare and synthesize selected links into a brief'
                                  : 'Requires server AI configuration'
                              }
                              className="btn-press inline-flex items-center gap-1 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white px-2.5 py-1.5 font-medium disabled:opacity-50"
                            >
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              Synthesize brief
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onBulkMarkRead(true)}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                          >
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Mark read
                          </button>
                          <button
                            type="button"
                            onClick={() => onBulkMarkRead(false)}
                            className="btn-press rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                          >
                            Mark unread
                          </button>
    
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              onBulkAddTag();
                            }}
                            className="inline-flex items-center gap-1"
                          >
                            <input
                              type="text"
                              aria-label="Tag to apply to selected bookmarks"
                              value={bulkTagInput}
                              onChange={(e) => onBulkTagInputChange(e.target.value)}
                              placeholder="Add tag..."
                              className="w-28 rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2 py-1 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={!bulkTagInput.trim()}
                              className="btn-press inline-flex items-center gap-1 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white px-2.5 py-1.5 font-medium disabled:opacity-50"
                            >
                              <Tag className="w-3 h-3" aria-hidden="true" />
                              Apply
                            </button>
                          </form>
    
                          <button
                            type="button"
                            onClick={onRequestBulkDelete}
                            className="btn-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </div>
                      )}
    </>
  );
}
