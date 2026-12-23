import {
  Bookmark as BookmarkIcon,
  BookOpenCheck,
  Compass,
  CornerDownLeft,
  Heart,
  LayoutGrid,
  Link2,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type NavSection,
} from '../types/bookmark';
import { validateAndPrepareUrl } from '../utils/urlUtils';

interface CommandPaletteProps {
  open: boolean;
  bookmarks: Bookmark[];
  theme: 'dark' | 'light';
  onClose: () => void;
  onSaveUrl: (url: string) => void;
  onAskSearch: (query: string) => void;
  onOpenBookmark: (bookmark: Bookmark) => void;
  onNavigate: (section: NavSection) => void;
  onToggleTheme: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Action' | 'Saved links' | 'Go to';
  label: string;
  subtitle?: string;
  icon: typeof Search;
  onExecute: () => void;
}

export function CommandPalette({
  open,
  bookmarks,
  theme,
  onClose,
  onSaveUrl,
  onAskSearch,
  onOpenBookmark,
  onNavigate,
  onToggleTheme,
}: CommandPaletteProps) {
  const [input, setInput] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setInput('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onWindowKeyDown, true);
    return () => window.removeEventListener('keydown', onWindowKeyDown, true);
  }, [open, onClose]);

  const items = useMemo<PaletteItem[]>(() => {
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
  }, [input, bookmarks, theme, onClose, onSaveUrl, onAskSearch, onOpenBookmark, onNavigate, onToggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [input]);

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(items.length - 1);
    }
  }, [activeIndex, items.length]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector(`[data-palette-index="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  const grouped: Array<{ group: PaletteItem['group']; entries: Array<{ item: PaletteItem; index: number }> }> = [];
  items.forEach((item, index) => {
    const existing = grouped.find((g) => g.group === item.group);
    if (existing) {
      existing.entries.push({ item, index });
    } else {
      grouped.push({ group: item.group, entries: [{ item, index }] });
    }
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      return;
    }
    if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onExecute();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[#E5E8EE] dark:border-white/12 bg-white dark:bg-[#12151C] shadow-2xl overflow-hidden card-arrive"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E5E8EE] dark:border-white/[0.08]">
          <label
            htmlFor="command-palette-input"
            className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1.5"
          >
            Search links, paste a URL to save, or jump anywhere
          </label>
          <div className="flex items-center gap-2.5">
            <Search
              className="w-4 h-4 text-[#6B7585] dark:text-[#768092] shrink-0"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="command-palette-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a question, title, or https://..."
              className="flex-1 min-w-0 bg-transparent text-sm text-[#11141A] dark:text-[#F2F4F8] placeholder:text-[#6B7585] dark:placeholder:text-[#656F80] focus:outline-none"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close command palette"
              className="btn-press p-1 rounded-lg text-[#6B7585] dark:text-[#768092] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div ref={listRef} className="max-h-[360px] overflow-y-auto p-2 space-y-3" role="listbox">
          {grouped.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[#6B7585] dark:text-[#768092]">
              No matching commands or links.
            </p>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="space-y-0.5">
                <p className="px-3 py-1 text-[11px] font-medium text-[#6B7585] dark:text-[#768092]">
                  {section.group}
                </p>
                {section.entries.map(({ item, index }) => {
                  const Icon = item.icon;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-palette-index={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => item.onExecute()}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left border transition-colors ${
                        isActive
                          ? 'border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/[0.08] dark:bg-[#4F7DF3]/[0.14] text-[#11141A] dark:text-[#F2F4F8]'
                          : 'border-transparent text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? 'text-[#2553D6] dark:text-[#84A5FA]'
                              : 'text-[#6B7585] dark:text-[#768092]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                            {item.label}
                          </span>
                          {item.subtitle && (
                            <span className="block text-xs text-[#6B7585] dark:text-[#768092] truncate">
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                      </span>
                      {isActive && (
                        <CornerDownLeft
                          className="w-3.5 h-3.5 shrink-0 text-[#2553D6] dark:text-[#84A5FA]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#E5E8EE] dark:border-white/[0.08] bg-[#F7F8FA]/80 dark:bg-[#0B0D11]/60 flex items-center justify-between text-[11px] text-[#6B7585] dark:text-[#768092]">
          <span>Use ↑ ↓ to navigate · Enter to select</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
