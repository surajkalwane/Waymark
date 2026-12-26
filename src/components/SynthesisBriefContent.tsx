import { AlertCircle, BookOpen, Loader2 } from 'lucide-react';
import type { Bookmark, SynthesisBrief } from '../types/bookmark';

interface SynthesisBriefContentProps {
  status: 'idle' | 'loading' | 'ok' | 'unavailable' | 'insufficient' | 'error';
  brief: SynthesisBrief | null;
  errorMessage: string | null;
  bookmarks: Bookmark[];
  onClose: () => void;
  onOpenReader: (bookmark: Bookmark) => void;
}

export function SynthesisBriefContent({
  status,
  brief,
  errorMessage,
  bookmarks,
  onClose,
  onOpenReader,
}: SynthesisBriefContentProps) {
  const byId = new Map(bookmarks.map((bookmark) => [bookmark.id, bookmark]));

  return (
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
  );
}
