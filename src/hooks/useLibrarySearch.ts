import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  Bookmark,
  LibraryAnswerState,
  ParsedSearchIntent,
  SearchHistoryItem,
  SortOption,
} from '../types/bookmark';
import { fetchLibraryAnswer, understandNaturalSearch } from '../utils/api';
import { parseNaturalQueryLocal, rankBookmarksWithIntent } from '../utils/searchEngine';

export interface UseLibrarySearchOptions {
  allTopics: string[];
  bookmarks: Bookmark[];
  isOnline: boolean;
  semanticSearchEnabled: boolean;
  aiConfigured: boolean;
  setSearchHistory: Dispatch<SetStateAction<SearchHistoryItem[]>>;
  setSearchInput: Dispatch<SetStateAction<string>>;
  setSortBy: Dispatch<SetStateAction<SortOption>>;
  setVisibleLimit: Dispatch<SetStateAction<number>>;
}

export function useLibrarySearch({
  allTopics,
  bookmarks,
  isOnline,
  semanticSearchEnabled,
  aiConfigured,
  setSearchHistory,
  setSearchInput,
  setSortBy,
  setVisibleLimit,
}: UseLibrarySearchOptions) {
  const requestIdRef = useRef(0);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIntent, setActiveIntent] = useState<ParsedSearchIntent | null>(null);
  const [libraryAnswer, setLibraryAnswer] = useState<LibraryAnswerState | null>(null);

  const cancelSearch = useCallback(() => {
    requestIdRef.current += 1;
    setIsSearching(false);
    setActiveIntent(null);
    setLibraryAnswer(null);
  }, []);

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (!q) {
        cancelSearch();
        return;
      }

      const reqId = ++requestIdRef.current;
      const localIntent = parseNaturalQueryLocal(q, allTopics);
      setActiveIntent(localIntent);
      setSortBy('relevance');
      setVisibleLimit(12);

      const localMatches = rankBookmarksWithIntent(bookmarks, localIntent);
      setSearchHistory((prev) => {
        const next: SearchHistoryItem[] = [
          {
            id: `${Date.now()}`,
            query: q,
            createdAt: new Date().toISOString(),
            resultCount: localMatches.length,
          },
          ...prev.filter((item) => item.query.toLowerCase() !== q.toLowerCase()),
        ];
        return next.slice(0, 12);
      });

      const needsAiUpgrade = Boolean(isOnline && semanticSearchEnabled && aiConfigured);
      setIsSearching(needsAiUpgrade);

      const answerPromise =
        isOnline && aiConfigured && localMatches.length > 0
          ? (() => {
              setLibraryAnswer({ status: 'loading', answer: null, citedIds: [] });
              const topBookmarks = localMatches.slice(0, 8).map((m) => m.bookmark);
              return fetchLibraryAnswer(q, topBookmarks).then((ans) => {
                if (reqId !== requestIdRef.current) return;
                setLibraryAnswer({
                  status: ans.status,
                  answer: ans.answer,
                  citedIds: ans.citedIds,
                  reason: ans.reason,
                });
              });
            })()
          : (() => {
              setLibraryAnswer(null);
              return Promise.resolve();
            })();

      if (needsAiUpgrade) {
        try {
          const res = await understandNaturalSearch(q, allTopics);
          if (reqId !== requestIdRef.current) return;
          if (res.ok && res.intent) {
            const upgraded: ParsedSearchIntent = {
              rawQuery: q,
              semanticQuery: res.intent.semanticQuery || localIntent.semanticQuery,
              keywords: res.intent.keywords.length ? res.intent.keywords : localIntent.keywords,
              topics: res.intent.topics.length ? res.intent.topics : localIntent.topics,
              contentTypes: res.intent.contentTypes.length
                ? res.intent.contentTypes
                : localIntent.contentTypes,
              domains: res.intent.domains.length ? res.intent.domains : localIntent.domains,
              readStatus:
                res.intent.readStatus !== 'all'
                  ? res.intent.readStatus
                  : localIntent.readStatus,
              favoritesOnly: res.intent.favoritesOnly || localIntent.favoritesOnly,
              dateAfter: res.intent.dateAfter || localIntent.dateAfter,
              dateBefore: res.intent.dateBefore || localIntent.dateBefore,
              dateLabel: res.intent.dateLabel || localIntent.dateLabel,
              usedAi: res.intent.usedAi,
              usedSemanticEmbeddings: Boolean(res.intent.embedding),
              embedding: res.intent.embedding,
            };
            setActiveIntent(upgraded);
          }
        } finally {
          if (reqId === requestIdRef.current) setIsSearching(false);
        }
      }

      await answerPromise;
    },
    [
      allTopics,
      bookmarks,
      cancelSearch,
      isOnline,
      semanticSearchEnabled,
      aiConfigured,
      setSearchHistory,
      setSortBy,
      setVisibleLimit,
    ]
  );

  const clearSearch = useCallback(() => {
    cancelSearch();
    setSearchInput('');
    setSortBy((current) => (current === 'relevance' ? 'newest' : current));
  }, [cancelSearch, setSearchInput, setSortBy]);

  return {
    activeIntent,
    cancelSearch,
    clearSearch,
    isSearching,
    libraryAnswer,
    runSearch,
  };
}
