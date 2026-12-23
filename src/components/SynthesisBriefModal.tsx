import {
  AlertCircle,
  BookOpen,
  Copy,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Bookmark, SynthesisBrief } from '../types/bookmark';

interface SynthesisBriefModalProps {
  open: boolean;
  sourceLabel: string;
  bookmarks: Bookmark[];
  status: 'idle' | 'loading' | 'ok' | 'unavailable' | 'insufficient' | 'error';
  brief: SynthesisBrief | null;
  errorMessage: string | null;
  onClose: () => void;
  onRegenerate: (focusPrompt: string) => void;
  onOpenReader: (bookmark: Bookmark) => void;
  onCopyMarkdown: (markdown: string) => void;
}

function briefToMarkdown(brief: SynthesisBrief): string {
  const lines: string[] = [`# ${brief.title}`, '', brief.overview, ''];
  if (brief.commonThemes.length) {
    lines.push('## Shared themes');
    for (const t of brief.commonThemes) lines.push(`- ${t}`);
    lines.push('');
  }
  if (brief.keyDifferences.length) {
    lines.push('## Key differences');
    for (const d of brief.keyDifferences) lines.push(`- **${d.label}:** ${d.detail}`);
    lines.push('');
  }
  if (brief.comparisonRows.length) {
    lines.push('## Side-by-side comparison', '');
    lines.push('| Source | Focus | Best for | Trade-off |');
    lines.push('| --- | --- | --- | --- |');
    for (const row of brief.comparisonRows) {
      lines.push(
        `| ${row.title.replace(/\|/g, '/')} (${row.domain}) | ${row.focus.replace(/\|/g, '/')} | ${row.bestFor.replace(/\|/g, '/')} | ${row.tradeOff.replace(/\|/g, '/')} |`
      );
    }
    lines.push('');
  }
  if (brief.nextSteps.length) {
    lines.push('## Suggested next steps');
    for (const step of brief.nextSteps) lines.push(`- ${step}`);
  }
  return lines.join('\n');
}

export function SynthesisBriefModal({
  open,
  sourceLabel,
  bookmarks,
  status,
  brief,
  errorMessage,
  onClose,
  onRegenerate,
  onOpenReader,
  onCopyMarkdown,
}: SynthesisBriefModalProps) {
  const [focusInput, setFocusInput] = useState('');

  useEffect(() => {
    if (!open) return;
    setFocusInput('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const byId = new Map(bookmarks.map((b) => [b.id, b]));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onRegenerate(focusInput.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="synthesis-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E5E8EE] dark:border-white/[0.08] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#2553D6] dark:text-[#84A5FA] font-medium">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AI comparison brief · {sourceLabel}</span>
            </div>
            <h2
              id="synthesis-modal-title"
              className="mt-1 text-base sm:text-lg font-semibold text-[#11141A] dark:text-[#F2F4F8]"
            >
              {brief?.title || 'Synthesizing saved links'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {brief && (
              <button
                type="button"
                onClick={() => onCopyMarkdown(briefToMarkdown(brief))}
                className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 px-3 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Markdown
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison brief"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Focus Question Input */}
        <form
          onSubmit={handleSubmit}
          className="px-5 py-3 border-b border-[#E5E8EE] dark:border-white/[0.08] bg-[#F7F8FA]/80 dark:bg-[#0B0D11]/60 flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={focusInput}
            onChange={(e) => setFocusInput(e.target.value)}
            placeholder="Optional comparison focus (e.g. Compare tradeoffs, learning curve, and best use case)"
            aria-label="Comparison focus question"
            className="flex-1 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-3.5 py-2 text-xs text-[#11141A] dark:text-[#F2F4F8]"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="btn-press inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2553D6] dark:bg-[#4F7DF3] px-4 py-2 text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Synthesizing
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                {brief ? 'Update brief' : 'Generate brief'}
              </>
            )}
          </button>
        </form>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {status === 'loading' && (
            <div className="py-12 text-center space-y-3" role="status" aria-live="polite">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#2553D6] dark:text-[#4F7DF3]" aria-hidden="true" />
              <p className="text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
                Comparing {bookmarks.length} saved links...
              </p>
              <p className="text-xs text-[#6B7585] dark:text-[#768092]">
                Synthesizing summaries, highlights, notes, and takeaways into a unified brief.
              </p>
            </div>
          )}

          {(status === 'error' || status === 'unavailable' || status === 'insufficient') && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-4 text-xs text-amber-800 dark:text-amber-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage || 'Could not generate a comparison brief for these links.'}</span>
            </div>
          )}

          {status === 'ok' && brief && (
            <>
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-[#6B7585] dark:text-[#768092]">
                  Executive overview
                </h3>
                <p className="text-sm leading-relaxed text-[#11141A] dark:text-[#E2E7F0]">
                  {brief.overview}
                </p>
              </section>

              {(brief.commonThemes.length > 0 || brief.keyDifferences.length > 0) && (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08]">
                  {brief.commonThemes.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                        Shared themes
                      </h3>
                      <ul className="space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] list-disc pl-4 leading-relaxed">
                        {brief.commonThemes.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {brief.keyDifferences.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                        Key differences
                      </h3>
                      <ul className="space-y-2 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
                        {brief.keyDifferences.map((diff, idx) => (
                          <li key={idx}>
                            <strong className="font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                              {diff.label}:
                            </strong>{' '}
                            {diff.detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              {brief.comparisonRows.length > 0 && (
                <section className="space-y-3 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08]">
                  <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                    Source comparison
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-[#E5E8EE] dark:border-white/[0.08]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E5E8EE] dark:border-white/[0.08] bg-[#F7F8FA] dark:bg-[#0B0D11] text-[#6B7585] dark:text-[#768092]">
                          <th className="py-2.5 px-3 font-medium">Source</th>
                          <th className="py-2.5 px-3 font-medium">Primary focus</th>
                          <th className="py-2.5 px-3 font-medium">Best for</th>
                          <th className="py-2.5 px-3 font-medium">Trade-off</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06]">
                        {brief.comparisonRows.map((row) => {
                          const targetBm = byId.get(row.bookmarkId);
                          return (
                            <tr key={row.bookmarkId} className="align-top">
                              <td className="py-3 px-3 min-w-[180px]">
                                {targetBm ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenReader(targetBm);
                                    }}
                                    className="text-left font-medium text-[#2553D6] dark:text-[#84A5FA] hover:underline inline-flex items-start gap-1.5"
                                  >
                                    <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>{row.title}</span>
                                  </button>
                                ) : (
                                  <span className="font-medium text-[#11141A] dark:text-[#F2F4F8]">
                                    {row.title}
                                  </span>
                                )}
                                <span className="block mt-0.5 font-mono text-[11px] text-[#6B7585] dark:text-[#768092]">
                                  {row.domain}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
                                {row.focus}
                              </td>
                              <td className="py-3 px-3 text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
                                {row.bestFor}
                              </td>
                              <td className="py-3 px-3 text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
                                {row.tradeOff}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {brief.nextSteps.length > 0 && (
                <section className="space-y-2 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08]">
                  <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                    Suggested next steps
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] list-disc pl-4 leading-relaxed">
                    {brief.nextSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
