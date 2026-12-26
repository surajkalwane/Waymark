import type { MouseEvent, ReactNode, RefObject } from 'react';
import {
  Bookmark as BookmarkIcon,
  BookOpenCheck,
  Compass,
  Heart,
  LayoutGrid,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import type { NavSection } from '../types/bookmark';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof BookmarkIcon }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'all', label: 'All Bookmarks', icon: BookmarkIcon },
  { id: 'topics', label: 'Topics', icon: Compass },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'reading-list', label: 'Reading List', icon: BookOpenCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLE_MAP: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  all: 'All Bookmarks',
  topics: 'Topics',
  favorites: 'Favorites',
  'reading-list': 'Reading List',
  settings: 'Settings',
};

interface WorkspaceStats {
  total: number;
  unread: number;
  favorites: number;
  topics: number;
}

interface WorkspaceChromeProps {
  activeNav: NavSection;
  stats: WorkspaceStats;
  userName: string;
  isOnline: boolean;
  aiConfigured: boolean;
  mobileMenuOpen: boolean;
  theme: 'dark' | 'light';
  pendingOfflineCount: number;
  isSyncingOffline: boolean;
  mainScrollRef: RefObject<HTMLDivElement | null>;
  onNavigate: (section: NavSection) => void;
  onCloseMobileMenu: () => void;
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onToggleTheme: (event: MouseEvent<HTMLButtonElement>) => void;
  onAddLink: () => void;
  overlays: ReactNode;
  children: ReactNode;
}

export function WorkspaceChrome({
  activeNav,
  stats,
  userName,
  isOnline,
  aiConfigured,
  mobileMenuOpen,
  theme,
  pendingOfflineCount,
  isSyncingOffline,
  mainScrollRef,
  onNavigate,
  onCloseMobileMenu,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onToggleTheme,
  onAddLink,
  overlays,
  children,
}: WorkspaceChromeProps) {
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
                onClick={() => onNavigate(item.id)}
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
            onClick={() => onNavigate('settings')}
            className="w-full text-left group"
          >
            <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] truncate group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
              {userName}
            </p>
            <p className="text-[11px] text-[#6B7585] dark:text-[#768092] truncate">
              {!isOnline
                ? 'Offline · Local library'
                : aiConfigured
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
          onClick={onCloseMobileMenu}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-[#101319] border-r border-[#E5E8EE] dark:border-white/10 flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#E5E8EE] dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <BookmarkIcon className="w-5 h-5 text-[#2553D6] dark:text-[#4F7DF3]" aria-hidden="true" />
                <span className="font-display font-bold text-base">Waymark</span>
              </div>
              <button
                type="button"
                onClick={onCloseMobileMenu}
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
                    onClick={() => onNavigate(item.id)}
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
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden btn-press p-2 -ml-2 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] truncate whitespace-nowrap">
              {PAGE_TITLE_MAP[activeNav]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandPalette}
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
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="btn-press p-2 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onAddLink}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add link
            </button>
          </div>
        </header>

        <OfflineIndicator
          isOnline={isOnline}
          pendingCount={pendingOfflineCount}
          isSyncing={isSyncingOffline}
        />

        <main
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6"
        >
          <div className="max-w-6xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
      {overlays}
    </div>
  );
}
