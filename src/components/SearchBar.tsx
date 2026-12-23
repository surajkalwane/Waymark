import { Clock, Loader2, Search, X } from 'lucide-react';
import { type FormEvent } from 'react';
import {
  CONTENT_TYPE_LABELS,
  type ParsedSearchIntent,
  type SearchHistoryItem,
} from '../types/bookmark';

export const EXAMPLE_QUERIES = [
  'Python docs I saved last month',
  'Free AI coding tools',
  'Videos about building websites',
  "Links about machine learning I haven't read",
];

interface SearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmitSearch: (value: string) => void;
  onClearSearch: () => void;
  isSearching: boolean;
  activeIntent: ParsedSearchIntent | null;
  resultCount?: number;
  showSuggestions?: boolean;
  inputId?: string;
  searchHistory?: SearchHistoryItem[];
  onClearHistory?: () => void;
}

export function SearchBar({
  query,
  onQueryChange,
  onSubmitSearch,
  onClearSearch,
  isSearching,
  activeIntent,
  resultCount,
  showSuggestions = true,
  inputId = 'natural-search-input',
  searchHistory,
  onClearHistory,
}: SearchBarProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      onClearSearch();
      return;
    }
    onSubmitSearch(query.trim());
  };

  const understoodParts: string[] = [];
  if (activeIntent) {
    if (activeIntent.contentTypes.length) {
      understoodParts.push(
        `Type: ${activeIntent.contentTypes.map((c) => CONTENT_TYPE_LABELS[c]).join(', ')}`
      );
    }
    if (activeIntent.topics.length) {
      understoodParts.push(`Topics: ${activeIntent.topics.join(', ')}`);
    }
    if (activeIntent.readStatus !== 'all') {
      understoodParts.push(`Status: ${activeIntent.readStatus === 'unread' ? 'Unread' : 'Read'}`);
    }
    if (activeIntent.favoritesOnly) {
      understoodParts.push('Favorites only');
    }
    if (activeIntent.domains.length) {
      understoodParts.push(`Site: ${activeIntent.domains.join(', ')}`);
    }
    if (activeIntent.dateLabel) {
      understoodParts.push(`Date: ${activeIntent.dateLabel}`);
    }
    if (activeIntent.keywords.length && understoodParts.length < 4) {
      understoodParts.push(`Terms: ${activeIntent.keywords.slice(0, 4).join(', ')}`);
    }
  }

  return (
    <div className="space-y-2.5">
      <form onSubmit={handleSubmit} role="search">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] mb-2"
        >
          Search by meaning, topic, or question
        </label>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            {isSearching ? (
              <Loader2
                className="w-4 h-4 text-[#2553D6] dark:text-[#4F7DF3] absolute left-3.5 top-1/2 -translate-y-1/2 animate-spin pointer-events-none"
                aria-hidden="true"
              />
            ) : (
              <Search
                className="w-4 h-4 text-[#6B7585] dark:text-[#768092] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            )}
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Ask your saved links anything..."
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] pl-10 pr-10 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] placeholder:text-[#6B7585] dark:placeholder:text-[#656F80] focus:border-[#2553D6] dark:focus:border-[#4F7DF3] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search query"
                className="btn-press absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            title={!query.trim() ? 'Type a keyword or question to search your library.' : undefined}
            className="btn-press px-4 py-2.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-[#EEF1F6] dark:hover:bg-[#1E2330] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </div>
      </form>

      {/* Natural-language query examples */}
      {showSuggestions && !activeIntent && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#6B7585] dark:text-[#768092]">
          <span>Try:</span>
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                onQueryChange(example);
                onSubmitSearch(example);
              }}
              className="btn-press rounded-md px-2 py-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.07] dark:hover:bg-white/[0.08] hover:text-[#11141A] dark:hover:text-[#F2F4F8] transition-colors"
            >
              “{example}”
            </button>
          ))}
        </div>
      )}

      {/* Recent searches */}
      {!activeIntent && searchHistory && searchHistory.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#6B7585] dark:text-[#768092]">
          <span className="inline-flex items-center gap-1 shrink-0">
            <Clock className="w-3 h-3" aria-hidden="true" />
            Recent:
          </span>
          {searchHistory.slice(0, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onQueryChange(item.query);
                onSubmitSearch(item.query);
              }}
              className="btn-press rounded-md px-2 py-0.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] border border-[#E5E8EE] dark:border-white/[0.08] hover:border-[#CFD5E0] dark:hover:border-white/20 hover:text-[#11141A] dark:hover:text-[#F2F4F8] transition-colors max-w-[240px] truncate"
            >
              {item.query}
            </button>
          ))}
          {onClearHistory && (
            <button
              type="button"
              onClick={onClearHistory}
              className="btn-press ml-1 text-[11px] text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] underline underline-offset-2"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Active search interpretation strip */}
      {activeIntent && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-[#F1F3F7]/70 dark:bg-[#171B24]/70 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#525C6B] dark:text-[#9DA5B4]">
            <span className="font-medium text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
              {typeof resultCount === 'number'
                ? `${resultCount} ${resultCount === 1 ? 'result' : 'results'}`
                : 'Results'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeIntent.usedSemanticEmbeddings
                ? 'Semantic + keyword ranking'
                : activeIntent.usedAi
                ? 'AI query understanding + keyword match'
                : 'Smart keyword & filter fallback'}
            </span>
            {understoodParts.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#2553D6] dark:text-[#84A5FA]">
                  Understood: {understoodParts.join(' · ')}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClearSearch}
            className="btn-press font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] underline underline-offset-2 whitespace-nowrap"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
