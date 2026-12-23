export type ContentTypeCategory =
  | 'article'
  | 'video'
  | 'social'
  | 'documentation'
  | 'tool'
  | 'website';

export type NavSection =
  | 'dashboard'
  | 'all'
  | 'topics'
  | 'favorites'
  | 'reading-list'
  | 'settings';

export type SortOption = 'newest' | 'oldest' | 'relevance' | 'title';
export type ViewMode = 'grid' | 'list';

export type AnalysisSource = 'ai' | 'starter' | 'manual' | 'unavailable';
export type BackgroundAnalysisStatus = 'idle' | 'analyzing' | 'done' | 'failed';

export interface BookmarkHighlight {
  id: string;
  text: string;
  note?: string;
  createdAt: string;
  color?: 'amber' | 'blue' | 'emerald';
}

export interface LinkHealthState {
  status: 'ok' | 'broken' | 'blocked' | 'unknown';
  statusCode?: number;
  checkedAt: string;
  message?: string;
}

export interface Bookmark {
  id: string;
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  description: string;
  summary: string | null;
  thumbnail: string | null;
  favicon: string | null;
  author?: string | null;
  publishedAt?: string | null;
  tags: string[];
  contentType: ContentTypeCategory;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  notes: string;
  highlights?: BookmarkHighlight[];
  linkHealth?: LinkHealthState;
  isRead: boolean;
  isFavorite: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  lastViewedAt: string | null;
  analysisSource: AnalysisSource;
  analysisStatus?: BackgroundAnalysisStatus;
  analysisWarning?: string | null;
  extractionStatus: 'ok' | 'partial' | 'failed';
  extractionMessage?: string | null;
  manuallyEdited?: boolean;
  pendingOfflineSync?: boolean;
  embedding?: number[] | null;
  mainTextExcerpt?: string;
}

export interface SmartTopicGroup {
  id: string;
  name: string;
  description: string;
  bookmarkIds: string[];
  generatedAt?: string;
}

export interface SynthesisComparisonRow {
  bookmarkId: string;
  title: string;
  domain: string;
  focus: string;
  bestFor: string;
  tradeOff: string;
}

export interface SynthesisBrief {
  title: string;
  overview: string;
  commonThemes: string[];
  keyDifferences: Array<{ label: string; detail: string }>;
  comparisonRows: SynthesisComparisonRow[];
  nextSteps: string[];
}

export interface LibraryAnswerState {
  status: 'loading' | 'ok' | 'unavailable' | 'insufficient' | 'error';
  answer: string | null;
  citedIds: string[];
  reason?: string;
}

export interface WorkspaceUser {
  id: string;
  name: string;
  email: string;
  signedInAt: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  autoAnalyze: boolean;
  enableSemanticSearch: boolean;
  defaultViewMode: ViewMode;
  defaultSort: SortOption;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  createdAt: string;
  resultCount: number;
}

export interface ParsedSearchIntent {
  rawQuery: string;
  semanticQuery: string;
  keywords: string[];
  topics: string[];
  contentTypes: ContentTypeCategory[];
  domains: string[];
  readStatus: 'all' | 'read' | 'unread';
  favoritesOnly: boolean;
  dateAfter: string | null; // YYYY-MM-DD
  dateBefore: string | null; // YYYY-MM-DD
  dateLabel: string | null;
  usedAi: boolean;
  usedSemanticEmbeddings: boolean;
  embedding?: number[] | null;
}

export interface SearchResultItem {
  bookmark: Bookmark;
  score: number;
  semanticScore: number;
  keywordScore: number;
  matchReasons: string[];
}

export type SaveProgressStage =
  | 'idle'
  | 'validating'
  | 'fetching'
  | 'analyzing'
  | 'saving'
  | 'done'
  | 'error';

export const CONTENT_TYPE_LABELS: Record<ContentTypeCategory, string> = {
  article: 'Article',
  video: 'Video',
  social: 'Social Post',
  documentation: 'Documentation',
  tool: 'Tool',
  website: 'Website',
};

export const ALL_CONTENT_TYPES: ContentTypeCategory[] = [
  'article',
  'video',
  'documentation',
  'tool',
  'social',
  'website',
];

export interface ExtractedImageLink {
  url: string;
  domain: string;
  title: string;
  confidence: 'exact' | 'inferred';
  note: string;
}

export interface ImageLinkExtractionResult {
  status: 'ok' | 'empty' | 'unavailable' | 'error';
  detectedContext: string;
  links: ExtractedImageLink[];
  reason?: string;
}
