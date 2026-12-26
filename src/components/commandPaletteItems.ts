import {
  Bookmark as BookmarkIcon,
  BookOpenCheck,
  Compass,
  Heart,
  LayoutGrid,
  Link2,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type NavSection,
} from '../types/bookmark';
import { validateAndPrepareUrl } from '../utils/urlUtils';

export interface PaletteItem {
  id: string;
  group: 'Action' | 'Saved links' | 'Go to';
  label: string;
  subtitle?: string;
  icon: typeof Search;
  onExecute: () => void;
}

interface BuildCommandPaletteItemsOptions {
  input: string;
  bookmarks: Bookmark[];
  theme: 'dark' | 'light';
  onClose: () => void;
  onSaveUrl: (url: string) => void;
  onAskSearch: (query: string) => void;
  onOpenBookmark: (bookmark: Bookmark) => void;
  onNavigate: (section: NavSection) => void;
  onToggleTheme: () => void;
}

export function buildCommandPaletteItems({
  input,
  bookmarks,
  theme,
  onClose,
  onSaveUrl,
  onAskSearch,
  onOpenBookmark,
  onNavigate,
  onToggleTheme,
}: BuildCommandPaletteItemsOptions): PaletteItem[] {
    const trimmed = input.trim();
    const qLower = trimmed.toLowerCase();
    const results: PaletteItem[] = [];

    if (trimmed) {
      const urlCheck = validateAndPrepareUrl(trimmed);
      if (urlCheck.valid) {
        results.push({
          id: 'action-save-url',
          group: 'Action',
          label: `Save & analyze ${urlCheck.domain}`,
          subtitle: urlCheck.url,
          icon: Link2,
          onExecute: () => {
            onClose();
            onSaveUrl(urlCheck.url);
          },
        });
      }

      results.push({
        id: 'action-ask-library',
        group: 'Action',
        label: `Ask your library: “${trimmed}”`,
        subtitle: 'Semantic search + cited answer',
        icon: Sparkles,
        onExecute: () => {
          onClose();
          onAskSearch(trimmed);
        },
      });
    }

    const matchingBookmarks = trimmed
      ? bookmarks
          .filter((b) => {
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
            return hay.includes(qLower);
          })
          .slice(0, 6)
      : [...bookmarks]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 4);

    for (const bm of matchingBookmarks) {
      results.push({
        id: `bm-${bm.id}`,
        group: 'Saved links',
        label: bm.title,
        subtitle: `${bm.domain} · ${CONTENT_TYPE_LABELS[bm.contentType]}`,
        icon: BookmarkIcon,
        onExecute: () => {
          onClose();
          onOpenBookmark(bm);
        },
      });
    }

    const navCommands: PaletteItem[] = [
      {
        id: 'nav-dashboard',
        group: 'Go to',
        label: 'Dashboard',
        icon: LayoutGrid,
        onExecute: () => {
          onClose();
          onNavigate('dashboard');
        },
      },
      {
        id: 'nav-all',
        group: 'Go to',
        label: 'All Bookmarks',
        icon: BookmarkIcon,
        onExecute: () => {
          onClose();
          onNavigate('all');
        },
      },
      {
        id: 'nav-topics',
        group: 'Go to',
        label: 'Topics & Smart Groups',
        icon: Compass,
        onExecute: () => {
          onClose();
          onNavigate('topics');
        },
      },
      {
        id: 'nav-favorites',
        group: 'Go to',
        label: 'Favorites',
        icon: Heart,
        onExecute: () => {
          onClose();
          onNavigate('favorites');
        },
      },
      {
        id: 'nav-reading-list',
        group: 'Go to',
        label: 'Reading List',
        icon: BookOpenCheck,
        onExecute: () => {
          onClose();
          onNavigate('reading-list');
        },
      },
      {
        id: 'nav-settings',
        group: 'Go to',
        label: 'Settings',
        icon: Settings,
        onExecute: () => {
          onClose();
          onNavigate('settings');
        },
      },
      {
        id: 'cmd-theme',
        group: 'Go to',
        label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        icon: theme === 'dark' ? Sun : Moon,
        onExecute: () => {
          onClose();
          onToggleTheme();
        },
      },
    ];

    const filteredNav = trimmed
      ? navCommands.filter((cmd) => cmd.label.toLowerCase().includes(qLower))
      : navCommands;

    return [...results, ...filteredNav];
}
