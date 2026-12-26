import { Copy, Highlighter, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { BookmarkHighlight } from '../types/bookmark';
import { formatRelativeDate } from '../utils/urlUtils';

export const HIGHLIGHT_STYLES: Record<NonNullable<BookmarkHighlight['color']>, string> = {
  amber: 'bg-amber-300/40 dark:bg-amber-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
  blue: 'bg-sky-300/40 dark:bg-sky-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
  emerald:
    'bg-emerald-300/40 dark:bg-emerald-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
};

export const COLOR_SWATCH: Record<NonNullable<BookmarkHighlight['color']>, string> = {
  amber: 'bg-amber-400',
  blue: 'bg-sky-400',
  emerald: 'bg-emerald-400',
};

interface ReaderHighlightsPanelProps {
  highlights: BookmarkHighlight[];
  activeColor: NonNullable<BookmarkHighlight['color']>;
  onActiveColorChange: (color: NonNullable<BookmarkHighlight['color']>) => void;
  onAddHighlight: (text: string, note?: string) => void;
  onRemoveHighlight: (id: string) => void;
  onUpdateHighlightNote: (id: string, note: string) => void;
  onCopyText: (text: string, label?: string) => void;
}

export function ReaderHighlightsPanel({
  highlights,
  activeColor,
  onActiveColorChange,
  onAddHighlight,
  onRemoveHighlight,
  onUpdateHighlightNote,
  onCopyText,
}: ReaderHighlightsPanelProps) {
  const [manualOpen, setManualOpen] = useState(false);
  const [manualQuote, setManualQuote] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const saveHighlightNote = (id: string) => {
    onUpdateHighlightNote(id, noteDraft);
    setEditingNoteId(null);
    setNoteDraft('');
  };

  return (
          <aside className="px-5 py-6 bg-[#F7F8FA]/70 dark:bg-[#0B0D11]/60 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                  Highlights
                </h3>
                <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                  {highlights.length} saved {highlights.length === 1 ? 'passage' : 'passages'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualOpen((o) => !o)}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add quote
              </button>
            </div>

            {manualOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualQuote.trim()) return;
                  onAddHighlight(manualQuote, manualNote);
                  setManualQuote('');
                  setManualNote('');
                  setManualOpen(false);
                }}
                className="rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] p-3.5 space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={manualQuote}
                  onChange={(e) => setManualQuote(e.target.value)}
                  placeholder="Paste or type a passage to save..."
                  aria-label="Highlight quote text"
                  className="w-full rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-2 text-xs text-[#11141A] dark:text-[#F2F4F8] resize-none"
                />
                <input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Optional takeaway note..."
                  aria-label="Highlight note"
                  className="w-full rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {(['amber', 'blue', 'emerald'] as const).map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => onActiveColorChange(color)}
                        aria-label={`Color ${color}`}
                        aria-pressed={activeColor === color}
                        className={`w-4 h-4 rounded-full ${COLOR_SWATCH[color]} ${
                          activeColor === color ? 'ring-2 ring-offset-1 ring-[#2553D6]' : 'opacity-65'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={manualQuote.trim().length < 4}
                    className="btn-press rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {highlights.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CFD5E0] dark:border-white/15 px-4 py-8 text-center">
                <Highlighter className="w-5 h-5 mx-auto text-[#6B7585] dark:text-[#768092] mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]">
                  No highlights yet
                </p>
                <p className="mt-1 text-xs text-[#6B7585] dark:text-[#768092] leading-relaxed">
                  Select text in the article or click Add quote to collect passages that will also appear in search.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-3.5 space-y-2"
                  >
                    <p className="text-xs leading-relaxed text-[#11141A] dark:text-[#F2F4F8]">
                      <span className={HIGHLIGHT_STYLES[hl.color || 'amber']}>“{hl.text}”</span>
                    </p>

                    {editingNoteId === hl.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveHighlightNote(hl.id);
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add note..."
                          className="flex-1 min-w-0 rounded-lg border border-[#2553D6] px-2 py-1 text-xs bg-[#F7F8FA] dark:bg-[#0B0D11]"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#2553D6] px-2.5 py-1 text-[11px] font-medium text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      hl.note && (
                        <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4] italic">
                          Note: {hl.note}
                        </p>
                      )
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#6B7585] dark:text-[#768092]">
                      <span className="tabular-nums">{formatRelativeDate(hl.createdAt)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(hl.id);
                            setNoteDraft(hl.note || '');
                          }}
                          className="hover:text-[#11141A] dark:hover:text-[#F2F4F8] px-1.5 py-0.5 rounded"
                        >
                          {hl.note ? 'Edit note' : 'Add note'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyText(hl.text, 'Highlight copied')}
                          aria-label="Copy highlight"
                          className="p-1 hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                        >
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveHighlight(hl.id)}
                          aria-label="Delete highlight"
                          className="p-1 hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
  );
}
