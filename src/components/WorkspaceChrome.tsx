import type { MouseEvent, ReactNode, RefObject } from 'react';
import { WorkspaceNavigation, type WorkspaceStats } from './WorkspaceNavigation';
import {
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import type { NavSection } from '../types/bookmark';

const PAGE_TITLE_MAP: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  all: 'All Bookmarks',
  topics: 'Topics',
  favorites: 'Favorites',
  'reading-list': 'Reading List',
  settings: 'Settings',
};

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
  children,
}: WorkspaceChromeProps) {
  return (
    <div className="h-screen flex bg-[#F7F8FA] dark:bg-[#0B0D11] text-[#11141A] dark:text-[#F2F4F8] overflow-hidden">
      <WorkspaceNavigation
        activeNav={activeNav}
        stats={stats}
        userName={userName}
        isOnline={isOnline}
        aiConfigured={aiConfigured}
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={onNavigate}
        onCloseMobileMenu={onCloseMobileMenu}
      />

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
    </div>
  );
}
