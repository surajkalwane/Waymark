import {
  ArrowRight,
  Bookmark as BookmarkIcon,
  BookOpen,
  BookOpenCheck,
  Check,
  CheckCheck,
  Compass,
  Heart,
  LayoutGrid,
  List,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { BookmarkCard } from './components/BookmarkCard';
import { BookmarkModal } from './components/BookmarkModal';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmDialog } from './components/ConfirmDialog';
import { LibraryAnswerCard } from './components/LibraryAnswerCard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReaderDrawer } from './components/ReaderDrawer';
import {
  SaveLinkBar,
  type BatchSaveProgress,
  type SaveLinkOptions,
} from './components/SaveLinkBar';
import { SearchBar } from './components/SearchBar';
import { SettingsView } from './components/SettingsView';
import { SynthesisBriefModal } from './components/SynthesisBriefModal';
import { ToastHost, type ToastItem } from './components/ToastHost';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  buildTopicSummaries,
  TopicsView,
  type BackfillProgressState,
  type LinkHealthProgressState,
} from './components/TopicsView';
import { WorkspaceAuthScreen } from './components/WorkspaceAuthScreen';
import {
  ALL_CONTENT_TYPES,
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type BookmarkHighlight,
  type ContentTypeCategory,
  type LibraryAnswerState,
  type NavSection,
  type ParsedSearchIntent,
  type SaveProgressStage,
  type SearchHistoryItem,
  type SmartTopicGroup,
  type SortOption,
  type SynthesisBrief,
  type UserPreferences,
  type ViewMode,
  type WorkspaceUser,
} from './types/bookmark';
import {
  analyzeLinkContent,
  checkLinkHealth,
  clusterLibraryTopics,
  embedBookmarkText,
  fetchLibraryAnswer,
  fetchServerHealth,
  previewLink,
  synthesizeComparisonBrief,
  understandNaturalSearch,
  type PreviewMetadata,
  type ServerHealthResponse,
} from './utils/api';
import { parseImportedBookmarks } from './utils/importExport';
import { selectResurfacedBookmarks } from './utils/libraryInsights';
import {
  buildOfflineBookmarkDraft,
  getPendingOfflineSyncBookmarks,
  isNetworkOfflineError,
} from './utils/offlineSync';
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
import {
  buildEmbeddingDocumentText,
  normalizeUrlForDedup,
  validateAndPrepareUrl,
} from './utils/urlUtils';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof BookmarkIcon }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'all', label: 'All Bookmarks', icon: BookmarkIcon },
  { id: 'topics', label: 'Topics', icon: Compass },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'reading-list', label: 'Reading List', icon: BookOpenCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_SIZE = 12;

function dedupeTagsCaseInsensitive(tags: string[], max = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= max) break;
  }
  return out;
}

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

  // Save link & batch capture flow
  const [saveStage, setSaveStage] = useState<SaveProgressStage>('idle');
  const [saveStageMessage, setSaveStageMessage] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState<Bookmark | null>(null);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchSaveProgress | null>(null);

  // Search flow
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [activeIntent, setActiveIntent] = useState<ParsedSearchIntent | null>(null);
  const [libraryAnswer, setLibraryAnswer] = useState<LibraryAnswerState | null>(null);

  // Smart grouping, backfill, & link health
  const [isClustering, setIsClustering] = useState(false);
  const [clusterError, setClusterError] = useState<string | null>(null);
  const [backfillState, setBackfillState] = useState<BackfillProgressState | null>(null);
  const [linkHealthProgress, setLinkHealthProgress] = useState<LinkHealthProgressState | null>(
    null
  );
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
  const [reanalyzingIds, setReanalyzingIds] = useState<string[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const isOnline = useOnlineStatus();
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  const mainScrollRef = useRef<HTMLDivElement>(null);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const answerReqIdRef = useRef(0);
  const synthesisReqIdRef = useRef(0);
  const saveStageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backfillCancelRef = useRef(false);
  const healthCancelRef = useRef(false);
  const handledSaveParamRef = useRef(false);
  const offlineSyncRunningRef = useRef(false);
  const wasOfflineRef = useRef(!isOnline);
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
  const isLibraryNav =
    activeNav === 'all' || activeNav === 'favorites' || activeNav === 'reading-list';

  const displayedResults = useMemo(() => {
    let base = bookmarks;

    if (activeNav === 'favorites') {
      base = base.filter((b) => b.isFavorite);
    } else if (activeNav === 'reading-list') {
      base = base.filter((b) => !b.isRead);
    }

    if (isLibraryNav) {
      if (activeSmartGroup) {
        const idSet = new Set(activeSmartGroup.bookmarkIds);
        base = base.filter((b) => idSet.has(b.id));
      }

      if (filterTopic !== 'all') {
        const tLower = filterTopic.toLowerCase();
        base = base.filter((b) => b.tags.some((t) => t.toLowerCase() === tLower));
      }
      if (filterType !== 'all') {
        base = base.filter((b) => b.contentType === filterType);
      }
      if (filterDomain !== 'all') {
        base = base.filter((b) => b.domain === filterDomain);
      }
      if (activeNav === 'all') {
        if (filterReadStatus === 'read') {
          base = base.filter((b) => b.isRead);
        } else if (filterReadStatus === 'unread') {
          base = base.filter((b) => !b.isRead);
        }
      }
      if (filterDateRange !== 'all') {
        const days = filterDateRange === '7d' ? 7 : filterDateRange === '30d' ? 30 : 90;
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        const cutoffIso = cutoff.toISOString();
        base = base.filter((b) => b.createdAt >= cutoffIso);
      }
    }

    if (activeIntent) {
      const ranked = rankBookmarksWithIntent(base, activeIntent);
      if (sortBy === 'newest') {
        return [...ranked].sort((a, b) =>
          b.bookmark.createdAt.localeCompare(a.bookmark.createdAt)
        );
      }
      if (sortBy === 'oldest') {
        return [...ranked].sort((a, b) =>
          a.bookmark.createdAt.localeCompare(b.bookmark.createdAt)
        );
      }
      if (sortBy === 'title') {
        return [...ranked].sort((a, b) => a.bookmark.title.localeCompare(b.bookmark.title));
      }
      return ranked;
    }

    // Live instant client filtering while typing before hitting Enter
    const quick = searchInput.trim().toLowerCase();
    if (quick) {
      const filtered = base.filter((b) => {
        const hay = [
          b.title,
          b.domain,
          b.summary || '',
          b.description || '',
          b.notes,
          b.tags.join(' '),
          CONTENT_TYPE_LABELS[b.contentType],
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(quick);
      });
      base = filtered;
    }

    const sorted = [...base].sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return b.createdAt.localeCompare(a.createdAt);
    });

    return sorted.map((bookmark) => ({ bookmark, matchReasons: undefined as string[] | undefined }));
  }, [
    bookmarks,
    activeNav,
    isLibraryNav,
    activeSmartGroup,
    filterTopic,
    filterType,
    filterDomain,
    filterReadStatus,
    filterDateRange,
    activeIntent,
    searchInput,
    sortBy,
  ]);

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

  // Background AI enrichment for newly saved bookmarks (non-blocking)
  const enrichBookmarkInBackground = useCallback(
    async (
      bookmarkId: string,
      workspaceId: string,
      meta: PreviewMetadata,
      initialOptions?: SaveLinkOptions
    ) => {
      let summary: string | null = null;
      let aiTags: string[] = [];
      let contentType: ContentTypeCategory = meta.detectedTypeHint;
      let keyTakeaways: string[] = [];
      let suggestedSearchPhrases: string[] = [];
      let analysisSource: Bookmark['analysisSource'] = 'manual';
      let analysisStatus: Bookmark['analysisStatus'] = 'idle';
      let analysisWarning: string | null = null;
      let embedding: number[] | null = null;

      try {
        if (preferences.autoAnalyze && (meta.description || meta.mainText)) {
          const analysis = await analyzeLinkContent(meta);
          if (analysis.status === 'ok') {
            summary = analysis.summary;
            aiTags = analysis.topics;
            contentType = analysis.contentType;
            keyTakeaways = analysis.keyTakeaways;
            suggestedSearchPhrases = analysis.suggestedSearchPhrases;
            analysisSource = 'ai';
            analysisStatus = 'done';
          } else {
            analysisSource = 'unavailable';
            analysisStatus = analysis.status === 'error' ? 'failed' : 'idle';
            analysisWarning =
              analysis.reason || 'AI summary could not be generated for this page.';
          }
        } else if (!meta.description && !meta.mainText) {
          analysisSource = 'unavailable';
          analysisStatus = 'idle';
          analysisWarning =
            'Webpage content could not be extracted, so no summary was generated.';
        }

        if (preferences.enableSemanticSearch) {
          const textForEmbed = buildEmbeddingDocumentText({
            title: meta.title,
            domain: meta.domain,
            summary,
            description: meta.description,
            tags: dedupeTagsCaseInsensitive([...(initialOptions?.tags || []), ...aiTags], 12),
            contentType,
            keyTakeaways,
            suggestedSearchPhrases,
            notes: initialOptions?.note || '',
          });
          const embRes = await embedBookmarkText(textForEmbed);
          if (embRes.status === 'ok') {
            embedding = embRes.embedding;
          }
        }

        if (activeUserIdRef.current !== workspaceId) return;

        setBookmarks((prev) =>
          prev.map((b) => {
            if (b.id !== bookmarkId) return b;
            const mergedTags = dedupeTagsCaseInsensitive([...b.tags, ...aiTags], 12);
            return {
              ...b,
              summary: b.manuallyEdited && b.summary ? b.summary : summary ?? b.summary,
              tags: mergedTags,
              contentType: b.manuallyEdited ? b.contentType : contentType,
              keyTakeaways: keyTakeaways.length ? keyTakeaways : b.keyTakeaways,
              suggestedSearchPhrases: suggestedSearchPhrases.length
                ? suggestedSearchPhrases
                : b.suggestedSearchPhrases,
              analysisSource:
                analysisSource === 'ai'
                  ? 'ai'
                  : analysisSource === 'unavailable'
                  ? 'unavailable'
                  : b.analysisSource,
              analysisStatus,
              analysisWarning: analysisSource === 'ai' ? null : analysisWarning,
              embedding: embedding ?? b.embedding,
              updatedAt: new Date().toISOString(),
            };
          })
        );

        if (analysisSource === 'ai') {
          addToast(
            'success',
            'AI summary ready',
            `Added summary and tags for "${meta.title || meta.domain}".`
          );
        }
      } catch {
        if (activeUserIdRef.current !== workspaceId) return;
        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmarkId
              ? {
                  ...b,
                  analysisStatus: 'failed',
                  analysisWarning: 'Background AI enrichment did not complete.',
                }
              : b
          )
        );
      }
    },
    [preferences.autoAnalyze, preferences.enableSemanticSearch, addToast]
  );

  // Smart Save URL pipeline — instant card creation, background AI enrichment
  const handleSaveUrl = useCallback(
    async (rawUrl: string, options?: SaveLinkOptions): Promise<boolean> => {
      const silent = Boolean(options?.silent);
      if (saveStageTimerRef.current) {
        clearTimeout(saveStageTimerRef.current);
        saveStageTimerRef.current = null;
      }

      if (!silent) {
        setDuplicateMatch(null);
      }
      setSaveStage('validating');
      setSaveStageMessage('Checking URL format and duplicates...');

      const checked = validateAndPrepareUrl(rawUrl);
      if (!checked.valid) {
        if (!silent) {
          setSaveStage('error');
          setSaveStageMessage(checked.error || 'Please enter a valid http:// or https:// URL.');
        } else {
          setSaveStage('idle');
          setSaveStageMessage('');
        }
        return false;
      }

      const existing = bookmarksRef.current.find((b) => b.normalizedUrl === checked.normalizedUrl);
      if (existing) {
        if (!silent) {
          setDuplicateMatch(existing);
          addToast('info', 'Duplicate link detected', `"${existing.title}" is already in your library.`);
        }
        setSaveStage('idle');
        setSaveStageMessage('');
        return false;
      }

      const cleanTags = Array.from(
        new Set((options?.tags || []).map((t) => t.trim()).filter(Boolean))
      ).slice(0, 10);

      const saveOfflineDraft = () => {
        const offlineBookmark = buildOfflineBookmarkDraft({
          url: checked.url,
          normalizedUrl: checked.normalizedUrl,
          domain: checked.domain,
          tags: cleanTags,
          note: options?.note,
        });
        bookmarksRef.current = [offlineBookmark, ...bookmarksRef.current];
        setBookmarks((prev) => [offlineBookmark, ...prev]);
        setJustSavedId(offlineBookmark.id);
        setTimeout(() => setJustSavedId((curr) => (curr === offlineBookmark.id ? null : curr)), 1200);
        setSaveStage('done');
        setSaveStageMessage('');

        if (!silent) {
          addToast(
            'info',
            'Saved offline',
            `Added "${offlineBookmark.title}" — details & AI summary will sync when online.`
          );
          saveStageTimerRef.current = setTimeout(() => {
            setSaveStage('idle');
            saveStageTimerRef.current = null;
          }, 300);
        }
      };

      if (!isOnline) {
        saveOfflineDraft();
        return true;
      }

      setSaveStage('fetching');
      setSaveStageMessage(`Fetching webpage metadata from ${checked.domain}...`);

      let previewRes;
      try {
        previewRes = await previewLink(checked.url);
      } catch (err) {
        if (isNetworkOfflineError(err, isOnline)) {
          saveOfflineDraft();
          return true;
        }
        if (!silent) {
          setSaveStage('error');
          setSaveStageMessage(err instanceof Error ? err.message : 'Could not fetch this URL.');
        } else {
          setSaveStage('idle');
          setSaveStageMessage('');
        }
        return false;
      }

      const meta = previewRes.metadata;
      const canonicalNormalized = normalizeUrlForDedup(meta.url);
      const canonicalDup = bookmarksRef.current.find((b) => b.normalizedUrl === canonicalNormalized);
      if (canonicalDup) {
        if (!silent) {
          setDuplicateMatch(canonicalDup);
          addToast(
            'info',
            'Duplicate link detected',
            `This redirects to "${canonicalDup.title}", which is already saved.`
          );
        }
        setSaveStage('idle');
        setSaveStageMessage('');
        return false;
      }

      setSaveStage('saving');
      setSaveStageMessage('Saving to your library...');

      const hasExtractableText = Boolean(meta.description || meta.mainText);
      const shouldEnrich =
        Boolean(serverHealth?.aiConfigured) &&
        ((preferences.autoAnalyze && hasExtractableText) || preferences.enableSemanticSearch);

      const now = new Date().toISOString();
      const newBookmark: Bookmark = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: meta.url,
        normalizedUrl: canonicalNormalized,
        domain: meta.domain,
        title: meta.title || meta.domain,
        description: meta.description,
        summary: null,
        thumbnail: meta.thumbnail,
        favicon: meta.favicon,
        tags: cleanTags,
        contentType: meta.detectedTypeHint,
        keyTakeaways: [],
        suggestedSearchPhrases: [],
        notes: options?.note || '',
        isRead: false,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
        lastViewedAt: null,
        author: meta.author,
        publishedAt: meta.publishedAt,
        highlights: [],
        analysisSource: hasExtractableText ? 'manual' : 'unavailable',
        analysisStatus: shouldEnrich ? 'analyzing' : 'idle',
        analysisWarning: hasExtractableText
          ? null
          : previewRes.error ||
            previewRes.warning ||
            'Webpage content could not be extracted, so no summary was generated.',
        extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
        extractionMessage: previewRes.error || previewRes.warning || null,
        mainTextExcerpt: meta.mainText.slice(0, 12000),
        embedding: null,
      };

      bookmarksRef.current = [newBookmark, ...bookmarksRef.current];
      setBookmarks((prev) => [newBookmark, ...prev]);
      setJustSavedId(newBookmark.id);
      setTimeout(() => setJustSavedId((curr) => (curr === newBookmark.id ? null : curr)), 1200);
      setSaveStage('done');
      setSaveStageMessage('');

      if (!silent) {
        if (!previewRes.ok) {
          addToast(
            'info',
            'Saved with limited metadata',
            previewRes.error || 'The site blocked automatic reading, so you can edit details manually.'
          );
        } else if (shouldEnrich) {
          addToast(
            'success',
            'Saved instantly',
            `Added "${newBookmark.title}" — generating summary and tags in the background.`
          );
        } else {
          addToast('success', 'Link saved', `Added "${newBookmark.title}" to your library.`);
        }

        saveStageTimerRef.current = setTimeout(() => {
          setSaveStage('idle');
          saveStageTimerRef.current = null;
        }, 300);
      }

      if (shouldEnrich) {
        void enrichBookmarkInBackground(newBookmark.id, activeWorkspaceId, meta, options);
      }

      return true;
    },
    [
      activeWorkspaceId,
      isOnline,
      preferences.autoAnalyze,
      preferences.enableSemanticSearch,
      serverHealth?.aiConfigured,
      addToast,
      enrichBookmarkInBackground,
    ]
  );

  // Sync queued offline bookmarks automatically when internet connectivity returns
  const syncPendingOfflineBookmarks = useCallback(async () => {
    const workspaceId = activeUserIdRef.current;
    if (!workspaceId || !isOnline || offlineSyncRunningRef.current) return;

    const queue = getPendingOfflineSyncBookmarks(bookmarksRef.current);
    if (queue.length === 0) return;

    offlineSyncRunningRef.current = true;
    setIsSyncingOffline(true);

    let health = serverHealth;
    if (!health) {
      health = await fetchServerHealth().catch(() => null);
      if (health && activeUserIdRef.current === workspaceId) {
        setServerHealth(health);
      }
    }

    let syncedCount = 0;

    try {
      for (const bm of queue) {
        if (!navigator.onLine || activeUserIdRef.current !== workspaceId) break;
        try {
          const previewRes = await previewLink(bm.url);
          if (activeUserIdRef.current !== workspaceId) break;

          const meta = previewRes.metadata;
          const hasExtractableText = Boolean(meta.description || meta.mainText);
          const shouldEnrich =
            Boolean(health?.aiConfigured) &&
            ((preferences.autoAnalyze && hasExtractableText) || preferences.enableSemanticSearch);
          const now = new Date().toISOString();

          const updateBookmarkRecord = (item: Bookmark): Bookmark => {
            if (item.id !== bm.id) return item;
            return {
              ...item,
              url: meta.url || item.url,
              domain: meta.domain || item.domain,
              title: item.manuallyEdited ? item.title : meta.title || item.title,
              description: meta.description || item.description,
              thumbnail: meta.thumbnail || item.thumbnail,
              favicon: meta.favicon || item.favicon,
              author: meta.author || item.author,
              publishedAt: meta.publishedAt || item.publishedAt,
              contentType: item.manuallyEdited
                ? item.contentType
                : meta.detectedTypeHint || item.contentType,
              mainTextExcerpt: meta.mainText
                ? meta.mainText.slice(0, 12000)
                : item.mainTextExcerpt,
              extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
              extractionMessage: previewRes.error || previewRes.warning || null,
              analysisSource: hasExtractableText
                ? item.analysisSource
                : item.summary
                ? item.analysisSource
                : 'unavailable',
              analysisStatus: shouldEnrich ? 'analyzing' : 'idle',
              analysisWarning: hasExtractableText
                ? null
                : previewRes.error ||
                  previewRes.warning ||
                  'Webpage content could not be extracted, so no summary was generated.',
              pendingOfflineSync: false,
              updatedAt: now,
            };
          };

          bookmarksRef.current = bookmarksRef.current.map(updateBookmarkRecord);
          setBookmarks((prev) => prev.map(updateBookmarkRecord));
          syncedCount += 1;

          if (shouldEnrich) {
            void enrichBookmarkInBackground(bm.id, workspaceId, meta, {
              note: bm.notes,
              tags: bm.tags,
            });
          }
        } catch (err) {
          if (isNetworkOfflineError(err, navigator.onLine)) {
            break;
          }
          const failUpdate = (item: Bookmark): Bookmark =>
            item.id === bm.id
              ? {
                  ...item,
                  pendingOfflineSync: false,
                  extractionStatus: 'failed',
                  extractionMessage:
                    err instanceof Error ? err.message : 'Could not fetch this URL during sync.',
                  updatedAt: new Date().toISOString(),
                }
              : item;
          bookmarksRef.current = bookmarksRef.current.map(failUpdate);
          setBookmarks((prev) => prev.map(failUpdate));
        }
      }
    } finally {
      offlineSyncRunningRef.current = false;
      setIsSyncingOffline(false);
    }

    if (syncedCount > 0 && activeUserIdRef.current === workspaceId) {
      addToast(
        'success',
        `Synced ${syncedCount} offline ${syncedCount === 1 ? 'link' : 'links'}`,
        'Fetched webpage details and refreshed your library.'
      );
    }
  }, [
    isOnline,
    serverHealth,
    preferences.autoAnalyze,
    preferences.enableSemanticSearch,
    enrichBookmarkInBackground,
    addToast,
  ]);

  // Notify when connection transitions and auto-sync queued bookmarks when back online
  useEffect(() => {
    if (!user) return;
    if (!isOnline) {
      if (!wasOfflineRef.current) {
        wasOfflineRef.current = true;
        addToast(
          'info',
          'You are offline',
          'Browse, search, and save links locally — queued links will sync when back online.'
        );
      }
      return;
    }

    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      if (pendingOfflineBookmarks.length === 0) {
        addToast('success', 'Back online', 'Full AI search and webpage capture restored.');
      }
    }

    if (pendingOfflineBookmarks.length > 0) {
      void syncPendingOfflineBookmarks();
    }
  }, [
    user,
    isOnline,
    pendingOfflineBookmarks.length,
    syncPendingOfflineBookmarks,
    addToast,
  ]);

  // Batch save multiple pasted or image-extracted URLs sequentially
  const handleSaveBatchUrls = useCallback(
    async (urls: string[], options?: SaveLinkOptions): Promise<boolean> => {
      if (urls.length === 0) return false;
      const workspaceId = activeUserIdRef.current;
      let savedCount = 0;

      for (let i = 0; i < urls.length; i += 1) {
        if (activeUserIdRef.current !== workspaceId) break;
        const checked = validateAndPrepareUrl(urls[i]);
        setBatchProgress({
          current: i + 1,
          total: urls.length,
          currentDomain: checked.valid ? checked.domain : urls[i],
        });
        const ok = await handleSaveUrl(urls[i], { ...options, silent: true });
        if (ok) savedCount += 1;
      }

      setBatchProgress(null);
      setSaveStage('idle');
      setSaveStageMessage('');
      if (savedCount > 0) {
        addToast(
          'success',
          `Saved ${savedCount} ${savedCount === 1 ? 'link' : 'links'}`,
          savedCount < urls.length
            ? `${urls.length - savedCount} skipped as duplicates or unreachable.`
            : undefined
        );
      } else {
        addToast('info', 'No new links saved', 'All selected links were already saved or could not be reached.');
      }
      return savedCount > 0;
    },
    [handleSaveUrl, addToast]
  );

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

  // Re-analyze existing bookmark live
  const handleReanalyzeBookmark = useCallback(
    async (bookmark: Bookmark) => {
      if (!isOnline) {
        addToast('info', 'Offline mode', 'Re-analyzing links requires an internet connection.');
        return;
      }
      const workspaceId = activeUserIdRef.current;
      setReanalyzingIds((prev) => (prev.includes(bookmark.id) ? prev : [...prev, bookmark.id]));
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bookmark.id ? { ...b, analysisStatus: 'analyzing' } : b))
      );
      try {
        const previewRes = await previewLink(bookmark.url);
        const analysis = await analyzeLinkContent(previewRes.metadata);
        if (activeUserIdRef.current !== workspaceId) return;
        if (analysis.status !== 'ok') {
          setBookmarks((prev) =>
            prev.map((b) =>
              b.id === bookmark.id
                ? {
                    ...b,
                    thumbnail: previewRes.metadata.thumbnail || b.thumbnail,
                    favicon: previewRes.metadata.favicon || b.favicon,
                    description: previewRes.metadata.description || b.description,
                    mainTextExcerpt:
                      previewRes.metadata.mainText.slice(0, 12000) || b.mainTextExcerpt,
                    extractionStatus: previewRes.ok
                      ? previewRes.partial
                        ? 'partial'
                        : 'ok'
                      : 'failed',
                    extractionMessage: previewRes.error || previewRes.warning || null,
                    analysisStatus: analysis.status === 'error' ? 'failed' : 'idle',
                    analysisSource:
                      analysis.status === 'insufficient_content' ||
                      analysis.status === 'unavailable'
                        ? 'unavailable'
                        : b.analysisSource,
                    analysisWarning: analysis.reason || 'Could not generate AI summary.',
                  }
                : b
            )
          );
          addToast('info', 'Analysis unavailable', analysis.reason || 'Could not generate a new summary.');
          return;
        }

        const mergedTags = dedupeTagsCaseInsensitive([...analysis.topics, ...bookmark.tags], 12);
        const embedText = buildEmbeddingDocumentText({
          title: bookmark.manuallyEdited ? bookmark.title : previewRes.metadata.title || bookmark.title,
          domain: bookmark.domain,
          summary: analysis.summary,
          description: previewRes.metadata.description || bookmark.description,
          tags: mergedTags,
          contentType: analysis.contentType,
          keyTakeaways: analysis.keyTakeaways,
          suggestedSearchPhrases: analysis.suggestedSearchPhrases,
          notes: bookmark.notes,
        });
        const embRes = preferences.enableSemanticSearch
          ? await embedBookmarkText(embedText)
          : { status: 'unavailable' as const, embedding: null };

        if (activeUserIdRef.current !== workspaceId) return;

        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmark.id
              ? {
                  ...b,
                  title: b.manuallyEdited ? b.title : previewRes.metadata.title || b.title,
                  description: previewRes.metadata.description || b.description,
                  summary: analysis.summary,
                  tags: mergedTags,
                  contentType: analysis.contentType,
                  keyTakeaways: analysis.keyTakeaways,
                  suggestedSearchPhrases: analysis.suggestedSearchPhrases,
                  thumbnail: previewRes.metadata.thumbnail || b.thumbnail,
                  favicon: previewRes.metadata.favicon || b.favicon,
                  mainTextExcerpt:
                    previewRes.metadata.mainText.slice(0, 12000) || b.mainTextExcerpt,
                  analysisSource: 'ai',
                  analysisStatus: 'done',
                  analysisWarning: null,
                  extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
                  extractionMessage: previewRes.error || previewRes.warning || null,
                  embedding: embRes.status === 'ok' ? embRes.embedding : b.embedding,
                  updatedAt: new Date().toISOString(),
                }
              : b
          )
        );
        addToast('success', 'Bookmark updated with AI', `Refreshed summary and topics for "${bookmark.title}".`);
      } catch (err) {
        if (activeUserIdRef.current === workspaceId) {
          setBookmarks((prev) =>
            prev.map((b) =>
              b.id === bookmark.id ? { ...b, analysisStatus: 'failed' } : b
            )
          );
          addToast('error', 'Re-analysis failed', err instanceof Error ? err.message : 'Unexpected error.');
        }
      } finally {
        setReanalyzingIds((prev) => prev.filter((id) => id !== bookmark.id));
      }
    },
    [isOnline, preferences.enableSemanticSearch, addToast]
  );

  // Bookmark CRUD helpers
  const toggleFavorite = useCallback((id: string) => {
    setBookmarks((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, isFavorite: !b.isFavorite, updatedAt: new Date().toISOString() } : b
      )
    );
  }, []);

  const toggleRead = useCallback((id: string) => {
    setBookmarks((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, isRead: !b.isRead, updatedAt: new Date().toISOString() } : b
      )
    );
  }, []);

  const markViewed = useCallback((bookmark: Bookmark) => {
    setBookmarks((prev) =>
      prev.map((b) =>
        b.id === bookmark.id ? { ...b, lastViewedAt: new Date().toISOString() } : b
      )
    );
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
      prev.map((b) =>
        b.id === id ? { ...b, highlights, updatedAt: new Date().toISOString() } : b
      )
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
    const idSet = new Set(selectedIds);
    const now = new Date().toISOString();
    const next = bookmarksRef.current.map((b) =>
      idSet.has(b.id) ? { ...b, isRead: read, updatedAt: now } : b
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Marked ${selectedIds.length} as ${read ? 'read' : 'unread'}`);
    setSelectedIds([]);
  };

  const bulkAddTag = () => {
    const tag = bulkTagInput.trim();
    if (!tag) return;
    const idSet = new Set(selectedIds);
    const now = new Date().toISOString();
    const next = bookmarksRef.current.map((b) => {
      if (!idSet.has(b.id)) return b;
      const exists = b.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
      return exists ? b : { ...b, tags: [...b.tags, tag].slice(0, 12), updatedAt: now };
    });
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
        const idSet = new Set(selectedIds);
        const next = bookmarksRef.current.filter((b) => !idSet.has(b.id));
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
      const now = new Date().toISOString();
      const next = bookmarksRef.current.map((b) => {
        if (!b.tags.some((t) => t.toLowerCase() === oldLower)) return b;
        const mapped = b.tags.map((t) => (t.toLowerCase() === oldLower ? newName : t));
        const deduped = dedupeTagsCaseInsensitive(mapped, 12);
        return { ...b, tags: deduped, updatedAt: now };
      });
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
      const now = new Date().toISOString();
      const next = bookmarksRef.current.map((b) => {
        if (!b.tags.some((t) => t.toLowerCase() === lower)) return b;
        return {
          ...b,
          tags: b.tags.filter((t) => t.toLowerCase() !== lower),
          updatedAt: now,
        };
      });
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
      const now = new Date().toISOString();
      let affected = 0;

      const next = bookmarksRef.current.map((b) => {
        if (!b.tags.some((t) => t.toLowerCase() === srcLower)) return b;
        affected += 1;
        const mapped = b.tags.map((t) => (t.toLowerCase() === srcLower ? targetTag : t));
        return {
          ...b,
          tags: dedupeTagsCaseInsensitive(mapped, 12),
          updatedAt: now,
        };
      });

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

  // Sequential Link Health Checker
  const handleStartHealthCheck = useCallback(async () => {
    if (!isOnline) {
      addToast('info', 'Offline mode', 'Checking link availability requires an internet connection.');
      return;
    }
    const queue = [...bookmarksRef.current];
    const workspaceId = activeUserIdRef.current;
    if (queue.length === 0 || !workspaceId) return;

    healthCancelRef.current = false;
    setLinkHealthProgress({
      running: true,
      current: 0,
      total: queue.length,
      currentTitle: queue[0].title,
    });

    let brokenCount = 0;
    let checkedCount = 0;

    for (let i = 0; i < queue.length; i += 1) {
      if (healthCancelRef.current || activeUserIdRef.current !== workspaceId) break;
      const bm = queue[i];
      setLinkHealthProgress({
        running: true,
        current: i + 1,
        total: queue.length,
        currentTitle: bm.title,
      });

      const res = await checkLinkHealth(bm.url);
      if (healthCancelRef.current || activeUserIdRef.current !== workspaceId) break;

      if (res.status === 'broken') brokenCount += 1;
      checkedCount += 1;

      setBookmarks((prev) =>
        prev.map((item) =>
          item.id === bm.id
            ? {
                ...item,
                linkHealth: {
                  status: res.status,
                  statusCode: res.statusCode,
                  checkedAt: new Date().toISOString(),
                  message: res.message,
                },
              }
            : item
        )
      );
    }

    if (activeUserIdRef.current !== workspaceId) return;
    const cancelled = healthCancelRef.current;
    setLinkHealthProgress(null);
    addToast(
      cancelled ? 'info' : brokenCount > 0 ? 'info' : 'success',
      cancelled ? 'Health check stopped' : 'Link health check complete',
      `Checked ${checkedCount} links${brokenCount > 0 ? ` — ${brokenCount} broken detected` : ' — no broken links found'}.`
    );
  }, [isOnline, addToast]);

  const handleStopHealthCheck = useCallback(() => {
    healthCancelRef.current = true;
  }, []);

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

  // Throttled sequential Auto-Backfill enrichment queue
  const handleStartBackfill = useCallback(async () => {
    if (!isOnline) {
      addToast('info', 'Offline mode', 'Backfilling AI summaries requires an internet connection.');
      return;
    }
    const queue = [...unenrichedBookmarks];
    const workspaceId = activeUserIdRef.current;
    if (queue.length === 0 || !workspaceId) return;
    backfillCancelRef.current = false;
    setBackfillState({
      running: true,
      current: 0,
      total: queue.length,
      currentTitle: queue[0].title,
    });

    let enrichedCount = 0;

    for (let i = 0; i < queue.length; i += 1) {
      if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
      const bm = queue[i];
      setBackfillState({
        running: true,
        current: i,
        total: queue.length,
        currentTitle: bm.title,
      });

      setBookmarks((prev) =>
        prev.map((item) =>
          item.id === bm.id ? { ...item, analysisStatus: 'analyzing' } : item
        )
      );

      try {
        let meta: PreviewMetadata = {
          url: bm.url,
          domain: bm.domain,
          title: bm.title,
          description: bm.description,
          thumbnail: bm.thumbnail,
          favicon: bm.favicon,
          siteName: bm.domain,
          author: null,
          publishedAt: null,
          mainText: bm.mainTextExcerpt || '',
          wordCount: (bm.mainTextExcerpt || '').split(/\s+/).filter(Boolean).length,
          detectedTypeHint: bm.contentType,
        };

        let extractionStatus: Bookmark['extractionStatus'] = bm.extractionStatus;
        let extractionMessage: string | null = bm.extractionMessage || null;

        if (!meta.mainText && !meta.description) {
          const previewRes = await previewLink(bm.url);
          if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
          if (previewRes.ok) {
            meta = previewRes.metadata;
            extractionStatus = previewRes.partial ? 'partial' : 'ok';
            extractionMessage = previewRes.warning || null;
          } else {
            extractionStatus = 'failed';
            extractionMessage = previewRes.error || 'Could not extract webpage text.';
          }
        }

        let summary = bm.summary;
        let tags = bm.tags;
        let contentType = bm.contentType;
        let keyTakeaways = bm.keyTakeaways;
        let suggestedSearchPhrases = bm.suggestedSearchPhrases;
        let analysisSource = bm.analysisSource;
        let analysisStatus: Bookmark['analysisStatus'] =
          analysisSource === 'ai' || analysisSource === 'starter' ? 'done' : 'idle';
        let analysisWarning = bm.analysisWarning || null;

        if (extractionStatus === 'failed' && !summary && !meta.mainText && !meta.description) {
          analysisSource = 'unavailable';
          analysisStatus = 'failed';
          analysisWarning = extractionMessage || 'Could not read this webpage automatically.';
        } else if (!summary || (bm.analysisSource !== 'ai' && bm.analysisSource !== 'starter')) {
          const analysis = await analyzeLinkContent(meta);
          if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
          if (analysis.status === 'ok') {
            summary = analysis.summary;
            tags = dedupeTagsCaseInsensitive([...bm.tags, ...analysis.topics], 12);
            contentType = bm.manuallyEdited ? bm.contentType : analysis.contentType;
            keyTakeaways = analysis.keyTakeaways;
            suggestedSearchPhrases = analysis.suggestedSearchPhrases;
            analysisSource = 'ai';
            analysisStatus = 'done';
            analysisWarning = null;
          } else {
            analysisSource = 'unavailable';
            analysisStatus = analysis.status === 'error' ? 'failed' : 'idle';
            analysisWarning = analysis.reason || 'Could not generate AI summary.';
          }
        }

        let embedding = bm.embedding || null;
        if (preferences.enableSemanticSearch && !embedding && extractionStatus !== 'failed') {
          const embedText = buildEmbeddingDocumentText({
            title: bm.title,
            domain: bm.domain,
            summary,
            description: meta.description || bm.description,
            tags,
            contentType,
            keyTakeaways,
            suggestedSearchPhrases,
            notes: bm.notes,
          });
          const embRes = await embedBookmarkText(embedText);
          if (embRes.status === 'ok') embedding = embRes.embedding;
        }

        if (activeUserIdRef.current !== workspaceId) break;

        setBookmarks((prev) =>
          prev.map((item) =>
            item.id === bm.id
              ? {
                  ...item,
                  description: item.description || meta.description,
                  thumbnail: item.thumbnail || meta.thumbnail,
                  favicon: item.favicon || meta.favicon,
                  summary: item.manuallyEdited && item.summary ? item.summary : summary,
                  tags: dedupeTagsCaseInsensitive([...item.tags, ...tags], 12),
                  contentType: item.manuallyEdited ? item.contentType : contentType,
                  keyTakeaways,
                  suggestedSearchPhrases,
                  extractionStatus,
                  extractionMessage,
                  analysisSource,
                  analysisStatus,
                  analysisWarning,
                  embedding,
                  mainTextExcerpt: item.mainTextExcerpt || meta.mainText.slice(0, 12000),
                  updatedAt: new Date().toISOString(),
                }
              : item
          )
        );
        enrichedCount += 1;
      } catch {
        if (activeUserIdRef.current !== workspaceId) break;
        setBookmarks((prev) =>
          prev.map((item) =>
            item.id === bm.id
              ? { ...item, analysisStatus: 'failed' }
              : item
          )
        );
      }
    }

    if (activeUserIdRef.current !== workspaceId) return;
    const cancelled = backfillCancelRef.current;
    setBackfillState(null);
    addToast(
      cancelled ? 'info' : 'success',
      cancelled ? 'Enrichment paused' : 'Library enrichment complete',
      `Processed ${enrichedCount} ${enrichedCount === 1 ? 'link' : 'links'}.`
    );
  }, [isOnline, unenrichedBookmarks, preferences.enableSemanticSearch, addToast]);

  const handleStopBackfill = useCallback(() => {
    backfillCancelRef.current = true;
  }, []);

  // Import bookmarks
  const handleImportFile = useCallback(
    (content: string, fileName: string) => {
      const parsed = parseImportedBookmarks(content);
      if (parsed.error) {
        addToast('error', 'Import failed', parsed.error);
        return;
      }
      const existingNormalized = new Set(bookmarks.map((b) => b.normalizedUrl));
      const newItems: Bookmark[] = [];
      let duplicates = 0;

      for (const draft of parsed.items) {
        if (existingNormalized.has(draft.normalizedUrl)) {
          duplicates += 1;
          continue;
        }
        existingNormalized.add(draft.normalizedUrl);
        newItems.push({
          id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: draft.url,
          normalizedUrl: draft.normalizedUrl,
          domain: draft.domain,
          title: draft.title,
          description: draft.description,
          summary: draft.summary,
          thumbnail: null,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(draft.domain)}&sz=64`,
          tags: draft.tags,
          contentType: draft.contentType,
          keyTakeaways: draft.keyTakeaways,
          suggestedSearchPhrases: draft.suggestedSearchPhrases,
          notes: draft.notes,
          isRead: draft.isRead,
          isFavorite: draft.isFavorite,
          createdAt: draft.createdAt,
          updatedAt: new Date().toISOString(),
          lastViewedAt: null,
          analysisSource: draft.summary ? 'manual' : 'unavailable',
          extractionStatus: 'ok',
        });
      }

      if (newItems.length > 0) {
        const next = [...newItems, ...bookmarksRef.current];
        bookmarksRef.current = next;
        setBookmarks(next);
      }

      addToast(
        newItems.length > 0 ? 'success' : 'info',
        `Imported ${newItems.length} ${newItems.length === 1 ? 'link' : 'links'} from ${fileName}`,
        `${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped${
          parsed.skippedInvalid ? `, ${parsed.skippedInvalid} invalid skipped` : ''
        }.`
      );
    },
    [bookmarks, addToast]
  );

  // Workspace sign in / out
  const handleSignIn = (nextUser: WorkspaceUser) => {
    backfillCancelRef.current = true;
    healthCancelRef.current = true;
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
    setBackfillState(null);
    setLinkHealthProgress(null);
    setBatchProgress(null);
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    setDuplicateMatch(null);
    setSaveStage('idle');
    setSaveStageMessage('');
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
    setSynthesisState((prev) => ({ ...prev, open: false }));
    setDismissedResurfaceIds([]);
    setReanalyzingIds([]);
    addToast('success', `Signed in to ${nextUser.name}`);
  };

  const handleSignOut = () => {
    backfillCancelRef.current = true;
    healthCancelRef.current = true;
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
    setBackfillState(null);
    setLinkHealthProgress(null);
    setBatchProgress(null);
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    setDuplicateMatch(null);
    setSaveStage('idle');
    setSaveStageMessage('');
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
    setSynthesisState((prev) => ({ ...prev, open: false }));
    setReanalyzingIds([]);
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

  const pageTitleMap: Record<NavSection, string> = {
    dashboard: 'Dashboard',
    all: 'All Bookmarks',
    topics: 'Topics',
    favorites: 'Favorites',
    'reading-list': 'Reading List',
    settings: 'Settings',
  };

  const visibleSlice = displayedResults.slice(0, visibleLimit);
  const showLibraryFilters =
    activeNav === 'all' || activeNav === 'favorites' || activeNav === 'reading-list';

  return (
    <div className="h-screen flex bg-[#F7F8FA] dark:bg-[#0B0D11] text-[#11141A] dark:text-[#F2F4F8] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 flex-col shrink-0 border-r border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#101319]">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[#E5E8EE] dark:border-white/[0.06]">
          <BookmarkIcon className="w-5 h-5 text-[#2553D6] dark:text-[#4F7DF3] shrink-0" aria-hidden="true" />
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
            Waymark
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            const count =
              item.id === 'all'
                ? stats.total
                : item.id === 'favorites'
                ? stats.favorites
                : item.id === 'reading-list'
                ? stats.unread
                : item.id === 'topics'
                ? stats.topics
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`btn-press w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 text-[#2553D6] dark:text-[#84A5FA]'
                    : 'text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {count !== null && (
                  <span className="text-xs font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E8EE] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className="w-full text-left group"
          >
            <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] truncate group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
              {user.name}
            </p>
            <p className="text-[11px] text-[#6B7585] dark:text-[#768092] truncate">
              {!isOnline
                ? 'Offline · Local library'
                : serverHealth?.aiConfigured
                ? 'AI search ready'
                : 'Keyword search mode'}
            </p>
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/55 backdrop-blur-[2px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-[#101319] border-r border-[#E5E8EE] dark:border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#E5E8EE] dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <BookmarkIcon className="w-5 h-5 text-[#2553D6] dark:text-[#4F7DF3]" aria-hidden="true" />
                <span className="font-display font-bold text-base">Waymark</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#6B7585] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      isActive
                        ? 'bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 text-[#2553D6] dark:text-[#84A5FA]'
                        : 'text-[#525C6B] dark:text-[#9DA5B4]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Consistent single-row Top Bar */}
        <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 border-b border-[#E5E8EE] dark:border-white/[0.08] bg-white/95 dark:bg-[#0B0D11]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden btn-press p-2 -ml-2 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] truncate whitespace-nowrap">
              {pageTitleMap[activeNav]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open command palette"
              className="btn-press inline-flex items-center gap-2 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:border-[#CFD5E0] dark:hover:border-white/20 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Quick jump</span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] px-1 py-0.5 rounded border border-[#E5E8EE] dark:border-white/10 text-[#6B7585] dark:text-[#768092]">
                ⌘K
              </kbd>
            </button>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={(e) => handleToggleThemeWithWipe(e)}
              aria-label={
                preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              title={preferences.theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="btn-press p-2 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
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
              className="btn-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add link
            </button>
          </div>
        </header>

        {/* Offline / Syncing Status Strip */}
        <OfflineIndicator
          isOnline={isOnline}
          pendingCount={pendingOfflineBookmarks.length}
          isSyncing={isSyncingOffline}
        />

        {/* Scrollable Content Viewport */}
        <main
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
        >
          <div className="max-w-6xl mx-auto space-y-6">
            {/* DASHBOARD */}
            {activeNav === 'dashboard' && (
              <>
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#11141A] dark:text-[#F2F4F8]">
                    {user.name === 'Personal Library'
                      ? 'Welcome back'
                      : `Welcome back, ${user.name}`}
                  </h2>
                  <p className="text-sm text-[#525C6B] dark:text-[#9DA5B4]">
                    Paste a link to summarize and tag it automatically, or describe something you remember to find it instantly.
                  </p>
                </div>

                {/* Primary Save URL + Natural-Language Search */}
                <div className="space-y-4">
                  <SaveLinkBar
                    stage={saveStage}
                    stageMessage={saveStageMessage}
                    duplicateMatch={duplicateMatch}
                    availableTags={allTopics}
                    existingNormalizedUrls={existingNormalizedUrls}
                    batchProgress={batchProgress}
                    isOnline={isOnline}
                    onDismissDuplicate={() => setDuplicateMatch(null)}
                    onViewDuplicate={(bm) => {
                      setDuplicateMatch(null);
                      openReaderForBookmark(bm);
                    }}
                    onSaveUrl={handleSaveUrl}
                    onSaveBatchUrls={handleSaveBatchUrls}
                  />

                  <SearchBar
                    query={searchInput}
                    onQueryChange={(val) => {
                      setSearchInput(val);
                      if (!val.trim()) {
                        answerReqIdRef.current += 1;
                        setIsSearching(false);
                        setActiveIntent(null);
                        setLibraryAnswer(null);
                      }
                    }}
                    onSubmitSearch={runSearch}
                    onClearSearch={clearSearch}
                    isSearching={isSearching}
                    activeIntent={activeIntent}
                    resultCount={displayedResults.length}
                    searchHistory={searchHistory}
                    onClearHistory={() => {
                      setSearchHistory([]);
                      addToast('info', 'Search history cleared');
                    }}
                  />
                </div>

                {/* Quiet Library Summary Row (tabular numerals, single hairline divider) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E5E8EE] dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => navigateTo('all')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.total}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Total saved</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('reading-list')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.unread}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Unread links</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('favorites')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.favorites}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Favorites</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('topics')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.topics}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Topics</p>
                  </button>
                </div>

                {/* Search Results mode on Dashboard */}
                {activeIntent || searchInput.trim() ? (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                        Search results
                      </h3>
                      <button
                        type="button"
                        onClick={clearSearch}
                        className="text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                      >
                        Back to overview
                      </button>
                    </div>
                    {activeIntent && (
                      <LibraryAnswerCard
                        query={activeIntent.rawQuery}
                        answerState={libraryAnswer}
                        bookmarksById={bookmarksById}
                        onOpenBookmark={openReaderForBookmark}
                      />
                    )}
                    {displayedResults.length === 0 ? (
                      <EmptyLibraryState
                        title="No matching links found"
                        description="Try removing a date or status phrase, searching with broader words, or saving a new link related to this topic."
                        actionLabel="Clear search"
                        onAction={clearSearch}
                      />
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {displayedResults.slice(0, visibleLimit).map((item) => (
                            <BookmarkCard
                              key={item.bookmark.id}
                              bookmark={item.bookmark}
                              viewMode="grid"
                              isSelected={selectedIds.includes(item.bookmark.id)}
                              isJustSaved={justSavedId === item.bookmark.id}
                              matchReasons={item.matchReasons}
                              isReanalyzing={reanalyzingIds.includes(item.bookmark.id)}
                              onToggleSelect={toggleSelect}
                              onToggleFavorite={toggleFavorite}
                              onToggleRead={toggleRead}
                              onEdit={(b) => setEditingBookmarkId(b.id)}
                              onOpenReader={openReaderForBookmark}
                              onDelete={requestDeleteBookmark}
                              onReanalyze={handleReanalyzeBookmark}
                              onOpenExternal={markViewed}
                              onCopyUrl={copyUrl}
                              onTagClick={(tag) => {
                                setActiveSmartGroupId(null);
                                setFilterTopic(tag);
                                navigateTo('all');
                              }}
                            />
                          ))}
                        </div>
                        {displayedResults.length > visibleLimit && (
                          <div className="pt-2 text-center">
                            <button
                              type="button"
                              onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-5 py-2.5 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                            >
                              Show more ({displayedResults.length - visibleLimit} remaining)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>
                ) : (
                  <>
                    {/* Worth Revisiting & Unread Queue Nudge */}
                    {(resurfacedPicks.length > 0 || stats.unread > 0) && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                            Worth revisiting
                          </h3>
                          {stats.unread > 0 && (
                            <button
                              type="button"
                              onClick={() => navigateTo('reading-list')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline tabular-nums"
                            >
                              {stats.unread} unread in queue
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {resurfacedPicks.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {resurfacedPicks.map(({ bookmark: bm, reason }) => (
                              <div
                                key={`resurface-${bm.id}`}
                                className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-4 flex flex-col justify-between gap-3 hover:border-[#CFD5E0] dark:hover:border-white/[0.16] transition-colors"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-[11px] font-medium text-[#2553D6] dark:text-[#7398F8]">
                                      {reason}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDismissedResurfaceIds((prev) => [...prev, bm.id])
                                      }
                                      aria-label={`Dismiss ${bm.title} suggestion`}
                                      title="Dismiss suggestion"
                                      className="p-0.5 rounded text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                                    >
                                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => openReaderForBookmark(bm)}
                                    className="text-left text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors line-clamp-2"
                                  >
                                    {bm.title}
                                  </button>

                                  <p className="text-xs text-[#6B7585] dark:text-[#768092] truncate">
                                    {bm.domain}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E8EE] dark:border-white/[0.06]">
                                  <button
                                    type="button"
                                    onClick={() => openReaderForBookmark(bm)}
                                    className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                                  >
                                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                    Read now
                                  </button>
                                  {!bm.isRead && (
                                    <button
                                      type="button"
                                      onClick={() => toggleRead(bm.id)}
                                      className="btn-press inline-flex items-center gap-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                                    >
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      Mark read
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3 flex items-center justify-between gap-3">
                            <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4]">
                              You have {stats.unread} unread {stats.unread === 1 ? 'link' : 'links'} waiting in your Reading List.
                            </p>
                            <button
                              type="button"
                              onClick={() => navigateTo('reading-list')}
                              className="btn-press shrink-0 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                            >
                              Open Reading List
                            </button>
                          </div>
                        )}
                      </section>
                    )}

                    {/* Recently Saved */}
                    <section className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                          Recently saved
                        </h3>
                        {bookmarks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigateTo('all')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                          >
                            View all {bookmarks.length}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {recentlySaved.length === 0 ? (
                        <EmptyLibraryState
                          title="Your library is ready"
                          description="Paste any public URL in the box above and Waymark will fetch its title, preview image, summary, and topic tags automatically."
                          actionLabel="Focus URL input"
                          onAction={() => document.getElementById('save-url-input')?.focus()}
                        />
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {recentlySaved.map((bm) => (
                            <BookmarkCard
                              key={bm.id}
                              bookmark={bm}
                              viewMode="grid"
                              isSelected={selectedIds.includes(bm.id)}
                              isJustSaved={justSavedId === bm.id}
                              isReanalyzing={reanalyzingIds.includes(bm.id)}
                              onToggleSelect={toggleSelect}
                              onToggleFavorite={toggleFavorite}
                              onToggleRead={toggleRead}
                              onEdit={(b) => setEditingBookmarkId(b.id)}
                              onOpenReader={openReaderForBookmark}
                              onDelete={requestDeleteBookmark}
                              onReanalyze={handleReanalyzeBookmark}
                              onOpenExternal={markViewed}
                              onCopyUrl={copyUrl}
                              onTagClick={(tag) => {
                                setActiveSmartGroupId(null);
                                setFilterTopic(tag);
                                navigateTo('all');
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Auto-generated topic collections */}
                    {topicSummaries.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                            Auto-organized topics
                          </h3>
                          <button
                            type="button"
                            onClick={() => navigateTo('topics')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                          >
                            Explore all
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {topicSummaries.slice(0, 8).map((t) => (
                            <button
                              key={t.name}
                              type="button"
                              onClick={() => {
                                setActiveSmartGroupId(null);
                                setFilterTopic(t.name);
                                navigateTo('all');
                              }}
                              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3 text-left hover:border-[#CFD5E0] dark:hover:border-white/[0.18] transition-colors"
                            >
                              <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                                {t.name}
                              </span>
                              <span className="block mt-0.5 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                                {t.count} {t.count === 1 ? 'link' : 'links'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Recently viewed */}
                    {recentlyViewed.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                          Recently opened
                        </h3>
                        <div className="space-y-2">
                          {recentlyViewed.map((bm) => (
                            <BookmarkCard
                              key={`viewed-${bm.id}`}
                              bookmark={bm}
                              viewMode="list"
                              isSelected={selectedIds.includes(bm.id)}
                              isReanalyzing={reanalyzingIds.includes(bm.id)}
                              onToggleSelect={toggleSelect}
                              onToggleFavorite={toggleFavorite}
                              onToggleRead={toggleRead}
                              onEdit={(b) => setEditingBookmarkId(b.id)}
                              onOpenReader={openReaderForBookmark}
                              onDelete={requestDeleteBookmark}
                              onReanalyze={handleReanalyzeBookmark}
                              onOpenExternal={markViewed}
                              onCopyUrl={copyUrl}
                              onTagClick={(tag) => {
                                setActiveSmartGroupId(null);
                                setFilterTopic(tag);
                                navigateTo('all');
                              }}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </>
            )}

            {/* ALL BOOKMARKS / FAVORITES / READING LIST */}
            {showLibraryFilters && (
              <div className="space-y-6">
                {activeNav === 'all' && (
                  <SaveLinkBar
                    stage={saveStage}
                    stageMessage={saveStageMessage}
                    duplicateMatch={duplicateMatch}
                    availableTags={allTopics}
                    existingNormalizedUrls={existingNormalizedUrls}
                    batchProgress={batchProgress}
                    isOnline={isOnline}
                    onDismissDuplicate={() => setDuplicateMatch(null)}
                    onViewDuplicate={(bm) => {
                      setDuplicateMatch(null);
                      openReaderForBookmark(bm);
                    }}
                    onSaveUrl={handleSaveUrl}
                    onSaveBatchUrls={handleSaveBatchUrls}
                  />
                )}

                <SearchBar
                  inputId="library-search-input"
                  query={searchInput}
                  onQueryChange={(val) => {
                    setSearchInput(val);
                    if (!val.trim()) {
                      answerReqIdRef.current += 1;
                      setIsSearching(false);
                      setActiveIntent(null);
                      setLibraryAnswer(null);
                    }
                  }}
                  onSubmitSearch={runSearch}
                  onClearSearch={clearSearch}
                  isSearching={isSearching}
                  activeIntent={activeIntent}
                  resultCount={displayedResults.length}
                  showSuggestions={false}
                  searchHistory={searchHistory}
                  onClearHistory={() => {
                    setSearchHistory([]);
                    addToast('info', 'Search history cleared');
                  }}
                />

                {activeIntent && (
                  <LibraryAnswerCard
                    query={activeIntent.rawQuery}
                    answerState={libraryAnswer}
                    bookmarksById={bookmarksById}
                    onOpenBookmark={openReaderForBookmark}
                  />
                )}

                {activeSmartGroup && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2553D6]/25 dark:border-[#4F7DF3]/30 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2.5 text-xs">
                    <div className="text-[#11141A] dark:text-[#F2F4F8]">
                      <span className="font-semibold">Smart group: {activeSmartGroup.name}</span>
                      <span className="mx-2 text-[#6B7585]">·</span>
                      <span className="text-[#525C6B] dark:text-[#9DA5B4]">
                        {activeSmartGroup.description}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSmartGroupId(null)}
                      className="btn-press font-medium text-[#2553D6] dark:text-[#84A5FA] hover:underline whitespace-nowrap"
                    >
                      Exit group
                    </button>
                  </div>
                )}

                {/* Filter & display toolbar */}
                <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label htmlFor="flt-topic" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Topic
                      </label>
                      <select
                        id="flt-topic"
                        value={filterTopic}
                        onChange={(e) => setFilterTopic(e.target.value)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">All topics</option>
                        {allTopics.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-type" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Type
                      </label>
                      <select
                        id="flt-type"
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value as ContentTypeCategory | 'all')}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">All types</option>
                        {ALL_CONTENT_TYPES.map((ct) => (
                          <option key={ct} value={ct}>
                            {CONTENT_TYPE_LABELS[ct]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-domain" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Domain
                      </label>
                      <select
                        id="flt-domain"
                        value={filterDomain}
                        onChange={(e) => setFilterDomain(e.target.value)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8] max-w-[160px]"
                      >
                        <option value="all">All sites</option>
                        {allDomains.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-date" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Date saved
                      </label>
                      <select
                        id="flt-date"
                        value={filterDateRange}
                        onChange={(e) => setFilterDateRange(e.target.value as 'all' | '7d' | '30d' | '90d')}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">Any time</option>
                        <option value="7d">Past 7 days</option>
                        <option value="30d">Past 30 days</option>
                        <option value="90d">Past 90 days</option>
                      </select>
                    </div>

                    {activeNav === 'all' && (
                      <div>
                        <label htmlFor="flt-status" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                          Status
                        </label>
                        <select
                          id="flt-status"
                          value={filterReadStatus}
                          onChange={(e) => setFilterReadStatus(e.target.value as 'all' | 'read' | 'unread')}
                          className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                        >
                          <option value="all">All</option>
                          <option value="unread">Unread</option>
                          <option value="read">Read</option>
                        </select>
                      </div>
                    )}

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="btn-press pb-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                  <div className="flex items-end gap-2.5">
                    <div>
                      <label htmlFor="flt-sort" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Sort by
                      </label>
                      <select
                        id="flt-sort"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="newest">Newest</option>
                        <option value="oldest">Oldest</option>
                        <option value="title">Title A–Z</option>
                        {activeIntent && <option value="relevance">Relevance</option>}
                      </select>
                    </div>

                    <div
                      className="inline-flex p-0.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F1F3F7] dark:bg-[#12151C]"
                      role="group"
                      aria-label="View layout"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('grid');
                          setPreferences((p) => ({ ...p, defaultViewMode: 'grid' }));
                        }}
                        aria-label="Grid view"
                        aria-pressed={viewMode === 'grid'}
                        className={`p-1.5 rounded-md transition-colors ${
                          viewMode === 'grid'
                            ? 'bg-white dark:bg-[#1E2330] text-[#11141A] dark:text-white shadow-sm'
                            : 'text-[#6B7585] dark:text-[#768092]'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('list');
                          setPreferences((p) => ({ ...p, defaultViewMode: 'list' }));
                        }}
                        aria-label="List view"
                        aria-pressed={viewMode === 'list'}
                        className={`p-1.5 rounded-md transition-colors ${
                          viewMode === 'list'
                            ? 'bg-white dark:bg-[#1E2330] text-[#11141A] dark:text-white shadow-sm'
                            : 'text-[#6B7585] dark:text-[#768092]'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bulk Selection Toolbar */}
                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
                        {selectedIds.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedIds(visibleSlice.map((r) => r.bookmark.id))}
                        className="text-[#2553D6] dark:text-[#84A5FA] hover:underline"
                      >
                        Select visible ({visibleSlice.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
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
                            const selectedBookmarks = selectedIds
                              .map((id) => bookmarksById.get(id))
                              .filter((b): b is Bookmark => Boolean(b));
                            void openSynthesisBrief(
                              selectedBookmarks,
                              `${selectedBookmarks.length} selected bookmarks`
                            );
                          }}
                          disabled={!serverHealth?.aiConfigured}
                          title={
                            serverHealth?.aiConfigured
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
                        onClick={() => bulkMarkRead(true)}
                        className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark read
                      </button>
                      <button
                        type="button"
                        onClick={() => bulkMarkRead(false)}
                        className="btn-press rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                      >
                        Mark unread
                      </button>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          bulkAddTag();
                        }}
                        className="inline-flex items-center gap-1"
                      >
                        <input
                          type="text"
                          aria-label="Tag to apply to selected bookmarks"
                          value={bulkTagInput}
                          onChange={(e) => setBulkTagInput(e.target.value)}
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
                        onClick={requestBulkDelete}
                        className="btn-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                {/* Result count */}
                <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                  Showing {visibleSlice.length} of {displayedResults.length}{' '}
                  {displayedResults.length === 1 ? 'bookmark' : 'bookmarks'}
                </p>

                {visibleSlice.length === 0 ? (
                  <EmptyLibraryState
                    title={
                      activeNav === 'favorites'
                        ? 'No favorite links yet'
                        : activeNav === 'reading-list'
                        ? 'All caught up on reading'
                        : hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'No bookmarks match your filters'
                        : 'No bookmarks saved yet'
                    }
                    description={
                      activeNav === 'favorites'
                        ? 'Tap the heart icon on any bookmark card to keep your best references right here.'
                        : activeNav === 'reading-list'
                        ? 'Every saved link has been marked as read. Save something new whenever you find an interesting page.'
                        : hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'Try clearing your search or filters to see your full library again.'
                        : 'Paste a URL on the Dashboard or above to add your first bookmark.'
                    }
                    actionLabel={
                      hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'Clear search & filters'
                        : 'Browse All Bookmarks'
                    }
                    onAction={() => {
                      if (hasActiveFilters || searchInput.trim() || activeIntent) {
                        resetFilters();
                        clearSearch();
                      } else {
                        navigateTo('all');
                      }
                    }}
                  />
                ) : (
                  <>
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                          : 'space-y-2.5'
                      }
                    >
                      {visibleSlice.map((item) => (
                        <BookmarkCard
                          key={item.bookmark.id}
                          bookmark={item.bookmark}
                          viewMode={viewMode}
                          isSelected={selectedIds.includes(item.bookmark.id)}
                          isJustSaved={justSavedId === item.bookmark.id}
                          matchReasons={item.matchReasons}
                          isReanalyzing={reanalyzingIds.includes(item.bookmark.id)}
                          onToggleSelect={toggleSelect}
                          onToggleFavorite={toggleFavorite}
                          onToggleRead={toggleRead}
                          onEdit={(b) => setEditingBookmarkId(b.id)}
                          onOpenReader={openReaderForBookmark}
                          onDelete={requestDeleteBookmark}
                          onReanalyze={handleReanalyzeBookmark}
                          onOpenExternal={markViewed}
                          onCopyUrl={copyUrl}
                          onTagClick={(tag) => setFilterTopic(tag)}
                        />
                      ))}
                    </div>

                    {displayedResults.length > visibleLimit && (
                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                          className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-5 py-2.5 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          Show more ({displayedResults.length - visibleLimit} remaining)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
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
                      backfillCancelRef.current = true;
                      healthCancelRef.current = true;
                      answerReqIdRef.current += 1;
                      clearWorkspaceData(activeWorkspaceId);
                      bookmarksRef.current = [];
                      setBookmarks([]);
                      setSearchHistory([]);
                      setSmartGroups([]);
                      setActiveSmartGroupId(null);
                      setLibraryAnswer(null);
                      setBackfillState(null);
                      setLinkHealthProgress(null);
                      setDismissedResurfaceIds([]);
                      setDuplicateMatch(null);
                      setSaveStage('idle');
                      setSaveStageMessage('');
                      setSelectedIds([]);
                      setConfirmState(null);
                      addToast('success', 'All saved bookmarks were deleted');
                    },
                  });
                }}
              />
            )}
          </div>
        </main>
      </div>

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
    </div>
  );
}

function EmptyLibraryState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#CFD5E0] dark:border-white/15 bg-white dark:bg-[#12151C] px-6 py-14 text-center">
      <BookmarkIcon
        className="w-7 h-7 mx-auto text-[#6B7585] dark:text-[#768092] mb-3"
        aria-hidden="true"
      />
      <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="btn-press mt-5 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
      >
        {actionLabel}
      </button>
    </div>
  );
}
