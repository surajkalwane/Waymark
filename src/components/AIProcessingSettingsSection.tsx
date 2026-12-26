import type { UserPreferences } from '../types/bookmark';
import type { ServerHealthResponse } from '../utils/api';

interface AIProcessingSettingsSectionProps {
  serverHealth: ServerHealthResponse | null;
  preferences: Pick<UserPreferences, 'autoAnalyze' | 'enableSemanticSearch'>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
}

export function AIProcessingSettingsSection({
  serverHealth,
  preferences,
  onUpdatePreferences,
}: AIProcessingSettingsSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
          AI analysis &amp; search
        </h3>
        <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
          {serverHealth?.aiConfigured
            ? `Connected via server using ${serverHealth.textModel} for summaries and tagging, and ${serverHealth.embeddingModel} for semantic similarity search.`
            : 'Server AI credentials are not active right now. Link metadata extraction still works, and search automatically uses smart keyword and filter matching.'}
        </p>
      </div>

      <div className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06]">
        <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
          <div>
            <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
              Auto-summarize new links
            </span>
            <span className="block text-xs text-[#6B7585] dark:text-[#768092]">
              Generate summaries, tags, content type, and takeaways when saving a URL.
            </span>
          </div>
          <input
            type="checkbox"
            checked={preferences.autoAnalyze}
            onChange={(e) => onUpdatePreferences({ autoAnalyze: e.target.checked })}
            className="w-4 h-4 accent-[#2553D6] dark:accent-[#4F7DF3] shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
          <div>
            <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
              Semantic natural-language search
            </span>
            <span className="block text-xs text-[#6B7585] dark:text-[#768092]">
              Combine vector similarity and AI query parsing with local keyword fallback.
            </span>
          </div>
          <input
            type="checkbox"
            checked={preferences.enableSemanticSearch}
            onChange={(e) => onUpdatePreferences({ enableSemanticSearch: e.target.checked })}
            className="w-4 h-4 accent-[#2553D6] dark:accent-[#4F7DF3] shrink-0"
          />
        </label>
      </div>
    </section>
  );
}
