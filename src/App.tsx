import {
  Search,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { BookmarkModal } from './components/BookmarkModal';
import { DashboardView } from './components/DashboardView';
import { BookmarksLibraryView } from './components/BookmarksLibraryView';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ReaderDrawer } from './components/ReaderDrawer';
import { SettingsView } from './components/SettingsView';
import { SynthesisBriefModal } from './components/SynthesisBriefModal';
import { ToastHost, type ToastItem } from './components/ToastHost';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useBookmarkCapture } from './hooks/useBookmarkCapture';
import { useLibraryMaintenance } from './hooks/useLibraryMaintenance';
import {
  buildTopicSummaries,
  TopicsView,
} from './components/TopicsView';
import { WorkspaceAuthScreen } from './components/WorkspaceAuthScreen';
import { WorkspaceChrome } from './components/WorkspaceChrome';
import {
  type Bookmark,
  type BookmarkHighlight,
  type ContentTypeCategory,
  type LibraryAnswerState,
  type NavSection,
  type ParsedSearchIntent,
  type SearchHistoryItem,
  type SmartTopicGroup,
  type SortOption,
  type SynthesisBrief,
  type UserPreferences,
  type ViewMode,
  type WorkspaceUser,
} from './types/bookmark';
import {
  clusterLibraryTopics,
  fetchLibraryAnswer,
  fetchServerHealth,
  previewLink,
  synthesizeComparisonBrief,
  understandNaturalSearch,
  type ServerHealthResponse,
} from './utils/api';
import { parseImportedBookmarks } from './utils/importExport';
import { buildImportedBookmarkRecords } from './utils/bookmarkImport';
import { getDisplayedBookmarks } from './utils/bookmarkFilters';
import {
  addTagToBookmarks,
  deleteBookmarksByIds,
  markBookmarkViewed,
  markBookmarksRead,
  mergeBookmarkTags,
  removeBookmarkTag,
  renameBookmarkTag,
  toggleBookmarkFavorite,
  toggleBookmarkRead,
  updateBookmarkHighlights,
} from './utils/bookmarkMutations';
import { selectResurfacedBookmarks } from './utils/libraryInsights';
import { getPendingOfflineSyncBookmarks } from './utils/offlineSync';
import {
  parseNaturalQueryLocal,
  rankBookmarksWithIntent,
} from './utils/searchEngine';
import {
  clearWorkspaceData,
  loadActiveUser,
  loadBookmarks,
  loadKnownWorkspaces,
  loadPreferences,
  loadSearchHistory,
  loadSmartGroups,
  saveActiveUser,
  saveBookmarks,
  savePreferences,
  saveSearchHistory,
  saveSmartGroups,
} from './utils/storage';

const PAGE_SIZE = 12;

export default function App() {
  const [user, setUser] = useState<WorkspaceUser | null>(() => loadActiveUser());
  const [knownWorkspaces, setKnownWorkspaces] = useState<WorkspaceUser[]>(() =>
    loadKnownWorkspaces()
  );

  const activeWorkspaceId = user?.id || 'local-default';

  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() =>
    user ? loadBookmarks(user.id) : []
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    user
      ? loadPreferences(user.id)
      : {
          theme: 'dark',
          autoAnalyze: true,
          enableSemanticSearch: true,
          defaultViewMode: 'grid',
          defaultSort: 'newest',
        }
  );
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>(() =>
    user ? loadSearchHistory(user.id) : []
  );
  const [smartGroups, setSmartGroups] = useState<SmartTopicGroup[]>(() =>
    user ? loadSmartGroups(user.id) : []
  );
  const [serverHealth, setServerHealth] = useState<ServerHealthResponse | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Filters & sorting
  const [viewMode, setViewMode] = useState<ViewMode>(preferences.defaultViewMode);
  const [sortBy, setSortBy] = useState<SortOption>(preferences.defaultSort);
  const [filterTopic, setFilterTopic] = useState<string>('all');
  const [filterType, setFilterType] = useState<ContentTypeCategory | 'all'>('all');
  const [filterDomain, setFilterDomain] = useState<string>('all');
  const [filterReadStatus, setFilterReadStatus] = useState<'all' | 'read' | 'unread'>('all');
  const [filterDateRange, setFilterDateRange] = useState<'all' | '7d' | '30d' | '90d'>('all');
  const [activeSmartGroupId, setActiveSmartGroupId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);


  // Search flow
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [activeIntent, setActiveIntent] = useState<ParsedSearchIntent | null>(null);
  const [libraryAnswer, setLibraryAnswer] = useState<LibraryAnswerState | null>(null);

  // Smart grouping, backfill, & link health
  const [isClustering, setIsClustering] = useState(false);
  const [clusterError, setClusterError] = useState<string | null>(null);
  const [dismissedResurfaceIds, setDismissedResurfaceIds] = useState<string[]>([]);

  // Selection / bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTagInput, setBulkTagInput] = useState('');

  // Reader drawer, synthesis modal, edit modal & async item actions
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null);
  const [readerBookmarkId, setReaderBookmarkId] = useState<string | null>(null);
  const [fetchingReaderTextId, setFetchingReaderTextId] = useState<string | null>(null);
  const [synthesisState, setSynthesisState] = useState<{
    open: boolean;
    sourceLabel: string;
    bookmarks: Bookmark[];
    status: 'idle' | 'loading' | 'ok' | 'unavailable' | 'insufficient' | 'error';
    brief: SynthesisBrief | null;
    errorMessage: string | null;
  }>({
    open: false,
    sourceLabel: '',
    bookmarks: [],
    status: 'idle',
    brief: null,
    errorMessage: null,
  });
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const isOnline = useOnlineStatus();

  const mainScrollRef = useRef<HTMLDivElement>(null);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const answerReqIdRef = useRef(0);
  const synthesisReqIdRef = useRef(0);
  const handledSaveParamRef = useRef(false);
  const bookmarksRef = useRef<Bookmark[]>(bookmarks);
  const activeUserIdRef = useRef<string | null>(user?.id ?? null);

  useEffect(() => {
    activeUserIdRef.current = user?.id ?? null;
  }, [user?.id]);

  useEffect(() => {
    bookmarksRef.current = bookmarks;
  }, [bookmarks]);

  // Clear bulk selection when filters or search intent change so hidden cards are never bulk-modified
  useEffect(() => {
    setSelectedIds([]);
  }, [
    activeNav,
    filterTopic,
    filterType,
    filterDomain,
    filterReadStatus,
    filterDateRange,
    activeSmartGroupId,
    activeIntent,
  ]);

  // Hydrate health status initially and when reconnecting
  useEffect(() => {
    if (!isOnline) return;
    fetchServerHealth()
      .then((h) => setServerHealth(h))
      .catch(() => setServerHealth(null));
  }, [isOnline]);

  // Global Cmd+K / Ctrl+K shortcut for command palette & Escape for mobile drawer
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (confirmState) return;
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      } else if (
        e.key === 'Escape' &&
        mobileMenuOpen &&
        !confirmState &&
        !commandPaletteOpen &&
        !synthesisState.open &&
        !editingBookmarkId &&
        !readerBookmarkId
      ) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    user,
    confirmState,
    mobileMenuOpen,
    commandPaletteOpen,
    synthesisState.open,
    editingBookmarkId,
    readerBookmarkId,
  ]);

  // Sync Tailwind dark class with theme preference
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Persist workspace data cleanly on changes
  useEffect(() => {
    if (!user) return;
    saveBookmarks(user.id, bookmarks);
  }, [user, bookmarks]);

  useEffect(() => {
    if (!user) return;
    savePreferences(user.id, preferences);
  }, [user, preferences]);

  useEffect(() => {
    if (!user) return;
    saveSearchHistory(user.id, searchHistory);
  }, [user, searchHistory]);

  useEffect(() => {
    if (!user) return;
    saveSmartGroups(user.id, smartGroups);
  }, [user, smartGroups]);

  const addToast = useCallback(
    (tone: ToastItem['tone'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const navigateTo = useCallback(
    (section: NavSection) => {
      if (mainScrollRef.current) {
        scrollPositionsRef.current[activeNav] = mainScrollRef.current.scrollTop;
      }
      setActiveNav(section);
      setMobileMenuOpen(false);
      setSelectedIds([]);
      setVisibleLimit(PAGE_SIZE);
      requestAnimationFrame(() => {
        if (mainScrollRef.current) {
          mainScrollRef.current.scrollTop = scrollPositionsRef.current[section] ?? 0;
        }
      });
    },
    [activeNav]
  );

  const handleToggleThemeWithWipe = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>, explicitNext?: 'dark' | 'light') => {
      const nextTheme: 'dark' | 'light' =
        explicitNext ?? (preferences.theme === 'dark' ? 'light' : 'dark');
      if (nextTheme === preferences.theme) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const docWithVt = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };

      const applyTheme = () => {
        setPreferences((prev) => ({ ...prev, theme: nextTheme }));
        document.documentElement.classList.toggle('dark', nextTheme === 'dark');
      };

      if (prefersReduced || !docWithVt.startViewTransition) {
        applyTheme();
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = docWithVt.startViewTransition(applyTheme);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          // Graceful fallback when view transition is interrupted
        });
    },
    [preferences.theme]
  );

  // Derived collections & counts
  const bookmarksById = useMemo(
    () => new Map(bookmarks.map((b) => [b.id, b])),
    [bookmarks]
  );
  const existingNormalizedUrls = useMemo(
    () => new Set(bookmarks.map((b) => b.normalizedUrl)),
    [bookmarks]
  );
  const activeSmartGroup = useMemo(
    () => smartGroups.find((g) => g.id === activeSmartGroupId) || null,
    [smartGroups, activeSmartGroupId]
  );
  const pendingOfflineBookmarks = useMemo(
    () => getPendingOfflineSyncBookmarks(bookmarks),
    [bookmarks]
  );
  const {
    batchProgress,
    dismissDuplicate,
    duplicateMatch,
    handleSaveBatchUrls,
    handleSaveUrl,
    isSyncingOffline,
    justSavedId,
    resetCaptureState,
    saveStage,
    saveStageMessage,
    syncPendingOfflineBookmarks,
  } = useBookmarkCapture({
    activeUserIdRef,
    activeWorkspaceId,
    addToast,
    bookmarksRef,
    isOnline,
    pendingOfflineCount: pendingOfflineBookmarks.length,
    preferences,
    serverHealth,
    setBookmarks,
    setServerHealth,
    user,
  });

  const {
    backfillState,
    handleReanalyzeBookmark,
    handleStartBackfill,
    handleStartHealthCheck,
    handleStopBackfill,
    handleStopHealthCheck,
    linkHealthProgress,
    reanalyzingIds,
    resetMaintenanceState,
  } = useLibraryMaintenance({
    activeUserIdRef,
    addToast,
    bookmarks,
    bookmarksRef,
    isOnline,
    preferences,
    setBookmarks,
    unenrichedBookmarks,
  });
  const unenrichedBookmarks = useMemo(
    () =>
      bookmarks.filter((b) => {
        if (b.analysisStatus === 'analyzing' || b.analysisStatus === 'failed') return false;
        if (b.extractionStatus === 'failed') return false;
        const alreadyAttemptedUnavailable =
          b.analysisSource === 'unavailable' && Boolean(b.analysisWarning);
        if (alreadyAttemptedUnavailable) return false;
        const needsSummary = b.analysisSource !== 'ai' && b.analysisSource !== 'starter';
        const needsEmbedding = preferences.enableSemanticSearch && !b.embedding;
        return needsSummary || !b.summary || needsEmbedding;
      }),
    [bookmarks, preferences.enableSemanticSearch]
  );
  const topicSummaries = useMemo(() => buildTopicSummaries(bookmarks), [bookmarks]);
  const allTopics = useMemo(() => topicSummaries.map((t) => t.name), [topicSummaries]);
  const allDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookmarks) {
      counts.set(b.domain, (counts.get(b.domain) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([domain]) => domain);
  }, [bookmarks]);

  const stats = useMemo(() => {
    const unread = bookmarks.filter((b) => !b.isRead).length;
    const favorites = bookmarks.filter((b) => b.isFavorite).length;
    return {
      total: bookmarks.length,
      unread,
      favorites,
      topics: topicSummaries.length,
    };
  }, [bookmarks, topicSummaries.length]);

  const resurfacedPicks = useMemo(
    () => selectResurfacedBookmarks(bookmarks, Date.now(), 3, dismissedResurfaceIds),
    [bookmarks, dismissedResurfaceIds]
  );

  const recentlyViewed = useMemo(() => {
    return bookmarks
      .filter((b) => Boolean(b.lastViewedAt))
      .sort((a, b) => (b.lastViewedAt || '').localeCompare(a.lastViewedAt || ''))
      .slice(0, 3);
  }, [bookmarks]);

  const recentlySaved = useMemo(() => {
    return [...bookmarks]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
  }, [bookmarks]);

  // Execute natural-language + semantic search with instant local results and parallel cited Q&A
  const runSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      if (!q) {
        answerReqIdRef.current += 1;
        setIsSearching(false);
        setActiveIntent(null);
        setLibraryAnswer(null);
        return;
      }

      const reqId = ++answerReqIdRef.current;

      // 1. Apply local natural-language intent & ranking IMMEDIATELY so users never see an empty flash
      const localIntent = parseNaturalQueryLocal(q, allTopics);
      setActiveIntent(localIntent);
      setSortBy('relevance');
      setVisibleLimit(PAGE_SIZE);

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

      const needsAiUpgrade = Boolean(
        isOnline && preferences.enableSemanticSearch && serverHealth?.aiConfigured
      );
      setIsSearching(needsAiUpgrade);

      // 2. Synthesize cited Q&A answer in parallel from top matched links when online
      const answerPromise =
        isOnline && serverHealth?.aiConfigured && localMatches.length > 0
          ? (() => {
              setLibraryAnswer({ status: 'loading', answer: null, citedIds: [] });
              const topBookmarks = localMatches.slice(0, 8).map((m) => m.bookmark);
              return fetchLibraryAnswer(q, topBookmarks).then((ans) => {
                if (reqId !== answerReqIdRef.current) return;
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

      // 3. Upgrade ranking with AI intent + semantic embeddings when enabled
      if (needsAiUpgrade) {
        try {
          const res = await understandNaturalSearch(q, allTopics);
          if (reqId !== answerReqIdRef.current) return;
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
          if (reqId === answerReqIdRef.current) {
            setIsSearching(false);
          }
        }
      }

      await answerPromise;
    },
    [allTopics, bookmarks, isOnline, preferences.enableSemanticSearch, serverHealth?.aiConfigured]
  );

  const clearSearch = useCallback(() => {
    answerReqIdRef.current += 1;
    setIsSearching(false);
    setSearchInput('');
    setActiveIntent(null);
    setLibraryAnswer(null);
    if (sortBy === 'relevance') setSortBy('newest');
  }, [sortBy]);

  // Filtered + sorted library items (library toolbar filters only apply on library views, never leaking onto Dashboard)
  const displayedResults = useMemo(
    () =>
      getDisplayedBookmarks({
        bookmarks,
        activeNav,
        activeSmartGroup,
        filterTopic,
        filterType,
        filterDomain,
        filterReadStatus,
        filterDateRange,
        activeIntent,
        searchInput,
        sortBy,
      }),
    [
      bookmarks,
      activeNav,
      activeSmartGroup,
      filterTopic,
      filterType,
      filterDomain,
      filterReadStatus,
      filterDateRange,
      activeIntent,
      searchInput,
      sortBy,
    ]
  );

  const hasActiveFilters =
    activeSmartGroupId !== null ||
    filterTopic !== 'all' ||
    filterType !== 'all' ||
    filterDomain !== 'all' ||
    filterReadStatus !== 'all' ||
    filterDateRange !== 'all';

  const resetFilters = () => {
    setActiveSmartGroupId(null);
    setFilterTopic('all');
    setFilterType('all');
    setFilterDomain('all');
    setFilterReadStatus('all');
    setFilterDateRange('all');
  };

  // Bookmarklet / ?save=<url> quick-capture param
  useEffect(() => {
    if (!user || handledSaveParamRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const saveTarget = params.get('save');
    if (!saveTarget) return;

    handledSaveParamRef.current = true;
    params.delete('save');
    const qs = params.toString();
    const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    setActiveNav('dashboard');
    clearSearch();
    void handleSaveUrl(saveTarget);
  }, [user, clearSearch, handleSaveUrl]);

  // Bookmark CRUD helpers
  const toggleFavorite = useCallback((id: string) => {
    setBookmarks((prev) => toggleBookmarkFavorite(prev, id, new Date().toISOString()));
  }, []);

  const toggleRead = useCallback((id: string) => {
    setBookmarks((prev) => toggleBookmarkRead(prev, id, new Date().toISOString()));
  }, []);

  const markViewed = useCallback((bookmark: Bookmark) => {
    setBookmarks((prev) => markBookmarkViewed(prev, bookmark.id, new Date().toISOString()));
  }, []);

  const openReaderForBookmark = useCallback(
    (bookmark: Bookmark) => {
      markViewed(bookmark);
      setReaderBookmarkId(bookmark.id);
    },
    [markViewed]
  );

  const handleFetchArticleText = useCallback(
    async (bookmark: Bookmark) => {
      if (!isOnline) {
        addToast('info', 'Offline mode', 'Fetching article text requires an internet connection.');
        return;
      }
      const workspaceId = activeUserIdRef.current;
      setFetchingReaderTextId(bookmark.id);
      try {
        const previewRes = await previewLink(bookmark.url);
        if (activeUserIdRef.current !== workspaceId) return;
        const meta = previewRes.metadata;
        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmark.id
              ? {
                  ...b,
                  description: meta.description || b.description,
                  thumbnail: meta.thumbnail || b.thumbnail,
                  favicon: meta.favicon || b.favicon,
                  author: meta.author || b.author,
                  publishedAt: meta.publishedAt || b.publishedAt,
                  mainTextExcerpt: meta.mainText
                    ? meta.mainText.slice(0, 12000)
                    : b.mainTextExcerpt,
                  extractionStatus: previewRes.ok
                    ? previewRes.partial
                      ? 'partial'
                      : 'ok'
                    : 'failed',
                  extractionMessage: previewRes.error || previewRes.warning || null,
                  updatedAt: new Date().toISOString(),
                }
              : b
          )
        );
        if (meta.mainText) {
          addToast('success', 'Article text updated', `Fetched readable excerpt for "${bookmark.title}".`);
        } else {
          addToast(
            'info',
            'Limited readable text',
            previewRes.error || previewRes.warning || 'This webpage does not expose readable article text.'
          );
        }
      } catch (err) {
        addToast('error', 'Could not fetch text', err instanceof Error ? err.message : 'Network error.');
      } finally {
        setFetchingReaderTextId((curr) => (curr === bookmark.id ? null : curr));
      }
    },
    [isOnline, addToast]
  );

  const handleUpdateHighlights = useCallback((id: string, highlights: BookmarkHighlight[]) => {
    setBookmarks((prev) =>
      updateBookmarkHighlights(prev, id, highlights, new Date().toISOString())
    );
  }, []);

  const updateBookmark = useCallback(
    (id: string, updates: Partial<Bookmark>) => {
      setBookmarks((prev) => prev.map((b) => (b.id === id ? { ...b, ...updates } : b)));
      addToast('success', 'Changes saved');
    },
    [addToast]
  );

  const requestDeleteBookmark = useCallback(
    (bookmark: Bookmark) => {
      setConfirmState({
        title: 'Delete this bookmark?',
        description: `“${bookmark.title}” and its personal notes will be permanently removed from your library.`,
        confirmLabel: 'Delete permanently',
        onConfirm: () => {
          bookmarksRef.current = bookmarksRef.current.filter((b) => b.id !== bookmark.id);
          setBookmarks((prev) => prev.filter((b) => b.id !== bookmark.id));
          setSelectedIds((prev) => prev.filter((id) => id !== bookmark.id));
          if (editingBookmarkId === bookmark.id) setEditingBookmarkId(null);
          if (readerBookmarkId === bookmark.id) setReaderBookmarkId(null);
          setConfirmState(null);
          addToast('success', 'Bookmark deleted');
        },
      });
    },
    [editingBookmarkId, readerBookmarkId, addToast]
  );

  const copyText = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        addToast('success', label);
      } catch {
        addToast('error', 'Could not copy automatically', 'Please select and copy the text manually.');
      }
    },
    [addToast]
  );

  const copyUrl = useCallback(
    async (url: string) => {
      await copyText(url, 'Link copied to clipboard');
    },
    [copyText]
  );

  // Bulk actions
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const bulkMarkRead = (read: boolean) => {
    const next = markBookmarksRead(bookmarksRef.current, selectedIds, read, new Date().toISOString());
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Marked ${selectedIds.length} as ${read ? 'read' : 'unread'}`);
    setSelectedIds([]);
  };

  const bulkAddTag = () => {
    const tag = bulkTagInput.trim();
    if (!tag) return;
    const next = addTagToBookmarks(bookmarksRef.current, selectedIds, tag, new Date().toISOString());
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Added “${tag}” to ${selectedIds.length} bookmarks`);
    setBulkTagInput('');
    setSelectedIds([]);
  };

  const requestBulkDelete = () => {
    const count = selectedIds.length;
    setConfirmState({
      title: `Delete ${count} selected ${count === 1 ? 'bookmark' : 'bookmarks'}?`,
      description: 'These links and their notes will be permanently removed from this workspace.',
      confirmLabel: `Delete ${count}`,
      onConfirm: () => {
        const next = deleteBookmarksByIds(bookmarksRef.current, selectedIds);
        bookmarksRef.current = next;
        setBookmarks(next);
        setSelectedIds([]);
        setConfirmState(null);
        addToast('success', `Deleted ${count} ${count === 1 ? 'bookmark' : 'bookmarks'}`);
      },
    });
  };

  // Topic tag rename / remove across library
  const handleRenameTag = useCallback(
    (oldName: string, newName: string) => {
      const oldLower = oldName.toLowerCase();
      const next = renameBookmarkTag(bookmarksRef.current, oldName, newName, new Date().toISOString());
      bookmarksRef.current = next;
      setBookmarks(next);
      if (filterTopic.toLowerCase() === oldLower) setFilterTopic(newName);
      addToast('success', 'Topic renamed', `“${oldName}” is now “${newName}”.`);
    },
    [filterTopic, addToast]
  );

  const handleDeleteTag = useCallback(
    (tagName: string) => {
      const lower = tagName.toLowerCase();
      const next = removeBookmarkTag(bookmarksRef.current, tagName, new Date().toISOString());
      bookmarksRef.current = next;
      setBookmarks(next);
      if (filterTopic.toLowerCase() === lower) setFilterTopic('all');
      addToast('success', `Removed topic “${tagName}”`);
    },
    [filterTopic, addToast]
  );

  const handleMergeTag = useCallback(
    (sourceTag: string, targetTag: string) => {
      const srcLower = sourceTag.toLowerCase();
      const { bookmarks: next, affected } = mergeBookmarkTags(
        bookmarksRef.current,
        sourceTag,
        targetTag,
        new Date().toISOString()
      );

      bookmarksRef.current = next;
      setBookmarks(next);

      if (filterTopic.toLowerCase() === srcLower) setFilterTopic(targetTag);
      addToast(
        'success',
        'Tags merged',
        `Merged “${sourceTag}” into “${targetTag}” across ${affected} ${affected === 1 ? 'link' : 'links'}.`
      );
    },
    [filterTopic, addToast]
  );

  // AI Comparison Brief Synthesis
  const openSynthesisBrief = useCallback(
    async (targetBookmarks: Bookmark[], sourceLabel: string, focusPrompt?: string) => {
      const reqId = ++synthesisReqIdRef.current;
      const capped = targetBookmarks.slice(0, 12);
      if (!isOnline) {
        setSynthesisState({
          open: true,
          sourceLabel,
          bookmarks: capped,
          status: 'unavailable',
          brief: null,
          errorMessage: 'Generating an AI comparison brief requires an internet connection.',
        });
        return;
      }
      setSynthesisState({
        open: true,
        sourceLabel,
        bookmarks: capped,
        status: 'loading',
        brief: null,
        errorMessage: null,
      });

      const res = await synthesizeComparisonBrief(capped, focusPrompt);
      if (reqId !== synthesisReqIdRef.current) return;
      setSynthesisState((prev) => ({
        ...prev,
        status: res.status,
        brief: res.brief,
        errorMessage: res.reason || null,
      }));
    },
    [isOnline]
  );

  // AI Smart Grouping
  const handleGenerateSmartGroups = useCallback(async () => {
    if (!isOnline) {
      setClusterError('Smart grouping requires an internet connection.');
      return;
    }
    if (bookmarks.length < 2) return;
    setIsClustering(true);
    setClusterError(null);
    const res = await clusterLibraryTopics(bookmarks);
    setIsClustering(false);
    if (res.status === 'ok' && res.groups.length > 0) {
      setSmartGroups(res.groups);
      addToast('success', `Generated ${res.groups.length} smart groups`);
    } else {
      setClusterError(res.reason || 'Could not generate smart groups right now.');
    }
  }, [bookmarks, isOnline, addToast]);

  const handleSelectSmartGroup = useCallback(
    (group: SmartTopicGroup) => {
      resetFilters();
      setActiveSmartGroupId(group.id);
      navigateTo('all');
    },
    [navigateTo]
  );

  const handleClearSmartGroups = useCallback(() => {
    setSmartGroups([]);
    setActiveSmartGroupId(null);
    setClusterError(null);
    addToast('info', 'Smart groups cleared');
  }, [addToast]);

  // Import bookmarks
  const handleImportFile = useCallback(
    (content: string, fileName: string) => {
      const parsed = parseImportedBookmarks(content);
      if (parsed.error) {
        addToast('error', 'Import failed', parsed.error);
        return;
      }

      const result = buildImportedBookmarkRecords(
        bookmarksRef.current,
        parsed.items,
        new Date().toISOString(),
        () => `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      );

      if (result.importedCount > 0) {
        bookmarksRef.current = result.bookmarks;
        setBookmarks(result.bookmarks);
      }

      addToast(
        result.importedCount > 0 ? 'success' : 'info',
        `Imported ${result.importedCount} ${result.importedCount === 1 ? 'link' : 'links'} from ${fileName}`,
        `${result.duplicates} duplicate${result.duplicates === 1 ? '' : 's'} skipped${
          parsed.skippedInvalid ? `, ${parsed.skippedInvalid} invalid skipped` : ''
        }.`
      );
    },
    [addToast]
  );

  // Workspace sign in / out
  const handleSignIn = (nextUser: WorkspaceUser) => {
    resetMaintenanceState(true);
    answerReqIdRef.current += 1;
    synthesisReqIdRef.current += 1;
    saveActiveUser(nextUser);
    const nextPrefs = loadPreferences(nextUser.id);
    const nextBookmarks = loadBookmarks(nextUser.id);
    bookmarksRef.current = nextBookmarks;
    setKnownWorkspaces(loadKnownWorkspaces());
    setUser(nextUser);
    setBookmarks(nextBookmarks);
    setPreferences(nextPrefs);
    setViewMode(nextPrefs.defaultViewMode);
    setSortBy(nextPrefs.defaultSort);
    setSearchHistory(loadSearchHistory(nextUser.id));
    setSmartGroups(loadSmartGroups(nextUser.id));
    setActiveSmartGroupId(null);
    setActiveNav('dashboard');
    setSelectedIds([]);
    setActiveIntent(null);
    setLibraryAnswer(null);
    setSearchInput('');
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    resetCaptureState();
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
    setSynthesisState((prev) => ({ ...prev, open: false }));
    setDismissedResurfaceIds([]);
    addToast('success', `Signed in to ${nextUser.name}`);
  };

  const handleSignOut = () => {
    resetMaintenanceState(true);
    answerReqIdRef.current += 1;
    synthesisReqIdRef.current += 1;
    saveActiveUser(null);
    bookmarksRef.current = [];
    setUser(null);
    setBookmarks([]);
    setSelectedIds([]);
    setActiveIntent(null);
    setLibraryAnswer(null);
    setActiveSmartGroupId(null);
    setSearchInput('');
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    resetCaptureState();
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
    setSynthesisState((prev) => ({ ...prev, open: false }));
  };

  const editingBookmark = useMemo(
    () => bookmarks.find((b) => b.id === editingBookmarkId) || null,
    [bookmarks, editingBookmarkId]
  );

  const readerBookmark = useMemo(
    () => bookmarks.find((b) => b.id === readerBookmarkId) || null,
    [bookmarks, readerBookmarkId]
  );

  if (!user) {
    return (
      <>
        <WorkspaceAuthScreen
          knownWorkspaces={knownWorkspaces}
          onSignIn={handleSignIn}
        />
        <ToastHost
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const showLibraryFilters =
    activeNav === 'all' || activeNav === 'favorites' || activeNav === 'reading-list';

  return (
    <>
      <WorkspaceChrome
        activeNav={activeNav}
        stats={stats}
        userName={user.name}
        isOnline={isOnline}
        aiConfigured={Boolean(serverHealth?.aiConfigured)}
        mobileMenuOpen={mobileMenuOpen}
        theme={preferences.theme}
        pendingOfflineCount={pendingOfflineBookmarks.length}
        isSyncingOffline={isSyncingOffline}
        mainScrollRef={mainScrollRef}
        onNavigate={navigateTo}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onToggleTheme={handleToggleThemeWithWipe}
        onAddLink={() => {
          if (activeNav !== 'dashboard' && activeNav !== 'all') {
            navigateTo('dashboard');
          }
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const input =
                document.getElementById('save-url-input') ||
                document.getElementById('batch-url-input');
              if (input) {
                input.focus();
                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
              } else {
                const fallback = document.getElementById('image-scan-input')?.parentElement;
                fallback?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            });
          });
        }}
      >
            {/* DASHBOARD */}
            {activeNav === 'dashboard' && (
              <DashboardView
                userName={user.name}
                saveLinkBarProps={{
                  stage: saveStage,
                  stageMessage: saveStageMessage,
                  duplicateMatch,
                  availableTags: allTopics,
                  existingNormalizedUrls,
                  batchProgress,
                  isOnline,
                  onDismissDuplicate: dismissDuplicate,
                  onViewDuplicate: (bookmark) => {
                    dismissDuplicate();
                    openReaderForBookmark(bookmark);
                  },
                  onSaveUrl: handleSaveUrl,
                  onSaveBatchUrls: handleSaveBatchUrls,
                }}
                searchBarProps={{
                  query: searchInput,
                  onQueryChange: (value) => {
                    setSearchInput(value);
                    if (!value.trim()) {
                      answerReqIdRef.current += 1;
                      setIsSearching(false);
                      setActiveIntent(null);
                      setLibraryAnswer(null);
                    }
                  },
                  onSubmitSearch: runSearch,
                  onClearSearch: clearSearch,
                  isSearching,
                  activeIntent,
                  resultCount: displayedResults.length,
                  searchHistory,
                  onClearHistory: () => {
                    setSearchHistory([]);
                    addToast('info', 'Search history cleared');
                  },
                }}
                data={{
                  stats,
                  activeIntent,
                  searchInput,
                  libraryAnswer,
                  bookmarksById,
                  displayedResults,
                  visibleLimit,
                  selectedIds,
                  justSavedId,
                  reanalyzingIds,
                  resurfacedPicks,
                  bookmarks,
                  recentlySaved,
                  topicSummaries,
                  recentlyViewed,
                }}
                actions={{
                  onNavigate: navigateTo,
                  onClearSearch: clearSearch,
                  onShowMore: () => setVisibleLimit((prev) => prev + PAGE_SIZE),
                  onDismissResurface: (bookmarkId) =>
                    setDismissedResurfaceIds((prev) =>
                      prev.includes(bookmarkId) ? prev : [...prev, bookmarkId]
                    ),
                  onDashboardTagClick: (tag) => {
                    setActiveSmartGroupId(null);
                    setFilterTopic(tag);
                    navigateTo('all');
                  },
                  onOpenReader: openReaderForBookmark,
                  cardActions: {
                    onToggleSelect: toggleSelect,
                    onToggleFavorite: toggleFavorite,
                    onToggleRead: toggleRead,
                    onEdit: (bookmark) => setEditingBookmarkId(bookmark.id),
                    onOpenReader: openReaderForBookmark,
                    onDelete: requestDeleteBookmark,
                    onReanalyze: handleReanalyzeBookmark,
                    onOpenExternal: markViewed,
                    onCopyUrl: copyUrl,
                  },
                }}
              />
            )}
            {/* ALL BOOKMARKS / FAVORITES / READING LIST */}
            {showLibraryFilters && (
            <BookmarksLibraryView
              activeNav={activeNav}
              saveLinkBarProps={{
                stage: saveStage,
                stageMessage: saveStageMessage,
                duplicateMatch,
                availableTags: allTopics,
                existingNormalizedUrls,
                batchProgress,
                isOnline,
                onDismissDuplicate: dismissDuplicate,
                onViewDuplicate: (bm) => {
                  dismissDuplicate();
                  openReaderForBookmark(bm);
                },
                onSaveUrl: handleSaveUrl,
                onSaveBatchUrls: handleSaveBatchUrls,
              }}
              searchBarProps={{
                inputId: 'library-search-input',
                query: searchInput,
                onQueryChange: (val) => {
                  setSearchInput(val);
                  if (!val.trim()) {
                    answerReqIdRef.current += 1;
                    setIsSearching(false);
                    setActiveIntent(null);
                    setLibraryAnswer(null);
                  }
                },
                onSubmitSearch: runSearch,
                onClearSearch: clearSearch,
                isSearching,
                activeIntent,
                resultCount: displayedResults.length,
                showSuggestions: false,
                searchHistory,
                onClearHistory: () => {
                  setSearchHistory([]);
                  addToast('info', 'Search history cleared');
                },
              }}
              data={{
                allTopics,
                allDomains,
                activeIntent,
                libraryAnswer,
                bookmarksById,
                activeSmartGroup,
                filterTopic,
                filterType,
                filterDomain,
                filterDateRange,
                filterReadStatus,
                hasActiveFilters,
                sortBy,
                viewMode,
                selectedIds,
                bulkTagInput,
                displayedResults,
                visibleLimit,
                searchInput,
                justSavedId,
                reanalyzingIds,
                aiConfigured: Boolean(serverHealth?.aiConfigured),
              }}
              actions={{
                onExitSmartGroup: () => setActiveSmartGroupId(null),
                onFilterTopicChange: setFilterTopic,
                onFilterTypeChange: setFilterType,
                onFilterDomainChange: setFilterDomain,
                onFilterDateRangeChange: setFilterDateRange,
                onFilterReadStatusChange: setFilterReadStatus,
                onResetFilters: resetFilters,
                onSortChange: setSortBy,
                onViewModeChange: (mode) => {
                  setViewMode(mode);
                  setPreferences((prev) => ({ ...prev, defaultViewMode: mode }));
                },
                onSelectVisible: setSelectedIds,
                onClearSelection: () => setSelectedIds([]),
                onSynthesizeSelected: () => {
                  const selectedBookmarks = selectedIds
                    .map((id) => bookmarksById.get(id))
                    .filter((bookmark): bookmark is Bookmark => Boolean(bookmark));
                  void openSynthesisBrief(
                    selectedBookmarks,
                    `${selectedBookmarks.length} selected bookmarks`
                  );
                },
                onBulkMarkRead: bulkMarkRead,
                onBulkAddTag: bulkAddTag,
                onBulkTagInputChange: setBulkTagInput,
                onRequestBulkDelete: requestBulkDelete,
                onEmptyAction: () => {
                  if (hasActiveFilters || searchInput.trim() || activeIntent) {
                    resetFilters();
                    clearSearch();
                  } else {
                    navigateTo('all');
                  }
                },
                onShowMore: () => setVisibleLimit((prev) => prev + PAGE_SIZE),
                cardActions: {
                  onToggleSelect: toggleSelect,
                  onToggleFavorite: toggleFavorite,
                  onToggleRead: toggleRead,
                  onEdit: (bookmark) => setEditingBookmarkId(bookmark.id),
                  onOpenReader: openReaderForBookmark,
                  onDelete: requestDeleteBookmark,
                  onReanalyze: handleReanalyzeBookmark,
                  onOpenExternal: markViewed,
                  onCopyUrl: copyUrl,
                  onTagClick: setFilterTopic,
                },
                onOpenReader: openReaderForBookmark,
              }}
            />
            )}
            
            {/* TOPICS VIEW */}
            {activeNav === 'topics' && (
              <TopicsView
                bookmarks={bookmarks}
                smartGroups={smartGroups}
                isClustering={isClustering}
                clusterError={clusterError}
                aiConfigured={Boolean(serverHealth?.aiConfigured)}
                unenrichedCount={unenrichedBookmarks.length}
                backfillState={backfillState}
                linkHealthProgress={linkHealthProgress}
                onSelectTopic={(topic) => {
                  setActiveSmartGroupId(null);
                  setFilterTopic(topic);
                  navigateTo('all');
                }}
                onRenameTag={handleRenameTag}
                onDeleteTag={handleDeleteTag}
                onMergeTag={handleMergeTag}
                onGenerateSmartGroups={handleGenerateSmartGroups}
                onSelectSmartGroup={handleSelectSmartGroup}
                onSynthesizeGroup={(group) => {
                  const groupBookmarks = group.bookmarkIds
                    .map((id) => bookmarksById.get(id))
                    .filter((b): b is Bookmark => Boolean(b));
                  void openSynthesisBrief(groupBookmarks, group.name);
                }}
                onClearSmartGroups={handleClearSmartGroups}
                onStartBackfill={handleStartBackfill}
                onStopBackfill={handleStopBackfill}
                onStartHealthCheck={handleStartHealthCheck}
                onStopHealthCheck={handleStopHealthCheck}
                onOpenReader={openReaderForBookmark}
                onDeleteBookmark={requestDeleteBookmark}
              />
            )}

            {/* SETTINGS VIEW */}
            {activeNav === 'settings' && (
              <SettingsView
                user={user}
                preferences={preferences}
                bookmarks={bookmarks}
                serverHealth={serverHealth}
                isOnline={isOnline}
                pendingSyncCount={pendingOfflineBookmarks.length}
                isSyncingOffline={isSyncingOffline}
                onSyncPendingOffline={() => void syncPendingOfflineBookmarks()}
                onUpdatePreferences={(patch) =>
                  setPreferences((prev) => ({ ...prev, ...patch }))
                }
                onToggleThemeWithWipe={handleToggleThemeWithWipe}
                onImportFileContent={handleImportFile}
                onImportError={(msg) => addToast('error', 'Import failed', msg)}
                onCopyText={copyText}
                onUpdateUserName={(newName) => {
                  const updated = { ...user, name: newName };
                  saveActiveUser(updated);
                  setUser(updated);
                  setKnownWorkspaces(loadKnownWorkspaces());
                  addToast('success', 'Workspace name updated');
                }}
                onSignOut={handleSignOut}
                onClearSampleBookmarks={() => {
                  const removed = bookmarksRef.current.filter((b) => b.analysisSource === 'starter').length;
                  const next = bookmarksRef.current.filter((b) => b.analysisSource !== 'starter');
                  bookmarksRef.current = next;
                  setBookmarks(next);
                  addToast('success', `Removed ${removed} sample ${removed === 1 ? 'link' : 'links'}`);
                }}
                onRequestDeleteAll={() => {
                  setConfirmState({
                    title: 'Permanently delete all saved data?',
                    description: `This removes all ${bookmarks.length} bookmarks and search history stored in “${user.name}”. Export a JSON backup first if you want a copy.`,
                    confirmLabel: 'Delete everything',
                    onConfirm: () => {
                      resetMaintenanceState();
                      answerReqIdRef.current += 1;
                      clearWorkspaceData(activeWorkspaceId);
                      bookmarksRef.current = [];
                      setBookmarks([]);
                      setSearchHistory([]);
                      setSmartGroups([]);
                      setActiveSmartGroupId(null);
                      setLibraryAnswer(null);
                      setDismissedResurfaceIds([]);
                      resetCaptureState();
                      setSelectedIds([]);
                      setConfirmState(null);
                      addToast('success', 'All saved bookmarks were deleted');
                    },
                  });
                }}
              />
            )}

      </WorkspaceChrome>

      {/* Global Cmd+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        bookmarks={bookmarks}
        theme={preferences.theme}
        onClose={() => setCommandPaletteOpen(false)}
        onSaveUrl={(url) => {
          if (activeNav !== 'dashboard' && activeNav !== 'all') {
            navigateTo('dashboard');
          }
          clearSearch();
          void handleSaveUrl(url);
        }}
        onAskSearch={(query) => {
          setSearchInput(query);
          if (activeNav !== 'dashboard' && activeNav !== 'all') {
            navigateTo('dashboard');
          }
          void runSearch(query);
        }}
        onOpenBookmark={openReaderForBookmark}
        onNavigate={navigateTo}
        onToggleTheme={() =>
          setPreferences((prev) => ({
            ...prev,
            theme: prev.theme === 'dark' ? 'light' : 'dark',
          }))
        }
      />

      {/* Reader Drawer & Highlights */}
      <ReaderDrawer
        bookmark={readerBookmark}
        isFetchingText={Boolean(readerBookmark && fetchingReaderTextId === readerBookmark.id)}
        onClose={() => setReaderBookmarkId(null)}
        onToggleRead={toggleRead}
        onToggleFavorite={toggleFavorite}
        onEditDetails={(bm) => {
          setReaderBookmarkId(null);
          setEditingBookmarkId(bm.id);
        }}
        onFetchArticleText={handleFetchArticleText}
        onUpdateHighlights={handleUpdateHighlights}
        onOpenExternal={markViewed}
        onCopyText={copyText}
        onNotify={addToast}
      />

      {/* AI Comparison Brief Modal */}
      <SynthesisBriefModal
        open={synthesisState.open}
        sourceLabel={synthesisState.sourceLabel}
        bookmarks={synthesisState.bookmarks}
        status={synthesisState.status}
        brief={synthesisState.brief}
        errorMessage={synthesisState.errorMessage}
        onClose={() => {
          synthesisReqIdRef.current += 1;
          setSynthesisState((prev) => ({ ...prev, open: false }));
        }}
        onRegenerate={(focus) =>
          void openSynthesisBrief(synthesisState.bookmarks, synthesisState.sourceLabel, focus)
        }
        onOpenReader={(bm) => {
          setSynthesisState((prev) => ({ ...prev, open: false }));
          openReaderForBookmark(bm);
        }}
        onCopyMarkdown={(md) => void copyText(md, 'Brief markdown copied')}
      />

      {/* Edit / Details Modal */}
      <BookmarkModal
        bookmark={editingBookmark}
        isReanalyzing={Boolean(editingBookmark && reanalyzingIds.includes(editingBookmark.id))}
        onClose={() => setEditingBookmarkId(null)}
        onSave={updateBookmark}
        onRequestDelete={requestDeleteBookmark}
        onReanalyze={handleReanalyzeBookmark}
        onToggleFavorite={toggleFavorite}
        onOpenExternal={markViewed}
        onOpenReader={(bm) => {
          setEditingBookmarkId(null);
          openReaderForBookmark(bm);
        }}
      />

      {/* Destructive Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Delete'}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Toasts */}
      <ToastHost
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
