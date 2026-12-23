import {
  BookmarkPlus,
  Copy,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bookmark, UserPreferences, WorkspaceUser } from '../types/bookmark';
import type { ServerHealthResponse } from '../utils/api';
import { buildBookmarkletHref } from '../utils/captureUtils';
import {
  exportBookmarksToCsv,
  exportBookmarksToJson,
  triggerFileDownload,
} from '../utils/importExport';
import { PWAInstallButton } from './PWAInstallButton';

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

interface SettingsViewProps {
  user: WorkspaceUser;
  preferences: UserPreferences;
  bookmarks: Bookmark[];
  serverHealth: ServerHealthResponse | null;
  isOnline?: boolean;
  pendingSyncCount?: number;
  isSyncingOffline?: boolean;
  onSyncPendingOffline?: () => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onToggleThemeWithWipe: (e: React.MouseEvent<HTMLButtonElement>, next: 'dark' | 'light') => void;
  onImportFileContent: (content: string, fileName: string) => void;
  onImportError?: (message: string) => void;
  onUpdateUserName: (name: string) => void;
  onSignOut: () => void;
  onClearSampleBookmarks: () => void;
  onRequestDeleteAll: () => void;
  onCopyText?: (text: string, label?: string) => void;
}

export function SettingsView({
  user,
  preferences,
  bookmarks,
  serverHealth,
  isOnline = true,
  pendingSyncCount = 0,
  isSyncingOffline = false,
  onSyncPendingOffline,
  onUpdatePreferences,
  onToggleThemeWithWipe,
  onImportFileContent,
  onImportError,
  onUpdateUserName,
  onSignOut,
  onClearSampleBookmarks,
  onRequestDeleteAll,
  onCopyText,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bookmarkletLinkRef = useRef<HTMLAnchorElement>(null);
  const [displayName, setDisplayName] = useState(user.name);
  const sampleCount = bookmarks.filter((b) => b.analysisSource === 'starter').length;
  const bookmarkletHref = useMemo(
    () =>
      buildBookmarkletHref(
        typeof window !== 'undefined' ? window.location.origin : 'https://waymark.app'
      ),
    []
  );

  useEffect(() => {
    bookmarkletLinkRef.current?.setAttribute('href', bookmarkletHref);
  }, [bookmarkletHref]);

  useEffect(() => {
    setDisplayName(user.name);
  }, [user.id, user.name]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        onImportError?.('Selected file exceeds the 10 MB import limit.');
        return;
      }
      const text = await file.text();
      onImportFileContent(text, file.name);
    } catch {
      onImportError?.('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">Settings</h2>
        <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
          Manage appearance, AI processing defaults, library backups, and local workspace privacy.
        </p>
      </div>

      {/* Offline Mode & App Installation */}
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
              Offline access &amp; app install
            </h3>
            <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
              Waymark caches its interface and stores your entire library locally so reading, search, and bookmarking work offline and sync automatically when online.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
              isOnline
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
            }`}
          >
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isOnline ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton variant="settings" />
          {pendingSyncCount > 0 && isOnline && onSyncPendingOffline && (
            <button
              type="button"
              disabled={isSyncingOffline}
              onClick={onSyncPendingOffline}
              className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`} aria-hidden="true" />
              {isSyncingOffline
                ? 'Syncing offline links...'
                : `Sync ${pendingSyncCount} offline ${pendingSyncCount === 1 ? 'link' : 'links'}`}
            </button>
          )}
        </div>
      </section>

      {/* AI Processing */}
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

      {/* Theme preference */}
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">Appearance</h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Choose your preferred workspace theme.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F1F3F7] dark:bg-[#0B0D11] border border-[#E5E8EE] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={(e) => onToggleThemeWithWipe(e, 'dark')}
            aria-pressed={preferences.theme === 'dark'}
            className={`btn-press inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              preferences.theme === 'dark'
                ? 'bg-[#171B24] text-white shadow-sm'
                : 'text-[#525C6B] hover:text-[#11141A]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            Dark theme
          </button>
          <button
            type="button"
            onClick={(e) => onToggleThemeWithWipe(e, 'light')}
            aria-pressed={preferences.theme === 'light'}
            className={`btn-press inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              preferences.theme === 'light'
                ? 'bg-white text-[#11141A] shadow-sm'
                : 'text-[#9DA5B4] hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            Light theme
          </button>
        </div>
      </section>

      {/* Export & Import */}
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Export &amp; import library
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Export all {bookmarks.length} saved bookmarks as JSON or CSV, or import from a Waymark JSON file or standard browser HTML bookmarks export. Duplicates are skipped automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={bookmarks.length === 0}
            title={bookmarks.length === 0 ? 'Save at least one bookmark before exporting.' : undefined}
            onClick={() =>
              triggerFileDownload(
                exportBookmarksToJson(bookmarks),
                `waymark-bookmarks-${new Date().toISOString().slice(0, 10)}.json`,
                'application/json'
              )
            }
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            disabled={bookmarks.length === 0}
            title={bookmarks.length === 0 ? 'Save at least one bookmark before exporting.' : undefined}
            onClick={() =>
              triggerFileDownload(
                exportBookmarksToCsv(bookmarks),
                `waymark-bookmarks-${new Date().toISOString().slice(0, 10)}.csv`,
                'text/csv;charset=utf-8'
              )
            }
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.html,.htm,application/json,text/html"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-press inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4]"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON or HTML
          </button>
        </div>
      </section>

      {/* Browser Bookmarklet Quick Capture */}
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Browser bookmarklet
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
            Drag this link to your browser bookmarks bar to save any webpage in one click, or copy the bookmarklet code into a manual browser bookmark.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            ref={bookmarkletLinkRef}
            onClick={(e) => {
              e.preventDefault();
              onCopyText?.(
                bookmarkletHref,
                'Bookmarklet copied — drag it to your bookmarks bar or paste as a bookmark URL'
              );
            }}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/uri-list', bookmarkletHref);
              e.dataTransfer.setData('text/plain', bookmarkletHref);
            }}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-dashed border-[#2553D6]/50 dark:border-[#4F7DF3]/50 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2 text-xs font-semibold text-[#2553D6] dark:text-[#84A5FA] cursor-grab active:cursor-grabbing"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Save to Waymark
          </a>

          <button
            type="button"
            onClick={() => onCopyText?.(bookmarkletHref, 'Bookmarklet code copied')}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copy bookmarklet
          </button>
        </div>
      </section>

      {/* Account & Workspace */}
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Workspace profile
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Your bookmarks are stored privately in this browser under your active workspace ({user.email}). Signing out preserves all saved data.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (displayName.trim()) onUpdateUserName(displayName.trim());
          }}
          className="flex flex-col sm:flex-row gap-2.5 sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="ws-display-name" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Display name
            </label>
            <input
              id="ws-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-[#11141A] dark:text-[#F2F4F8]"
            />
          </div>
          <button
            type="submit"
            disabled={!displayName.trim() || displayName.trim() === user.name}
            title={!displayName.trim() ? 'Display name cannot be empty.' : 'Change your display name to save.'}
            className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            Update name
          </button>
        </form>

        <div className="pt-2">
          <button
            type="button"
            onClick={onSignOut}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out / switch workspace
          </button>
        </div>
      </section>

      {/* Privacy & Data Management (Separated Danger Zone) */}
      <section className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.03] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
            Privacy &amp; data management
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Remove the starter sample links or permanently erase every bookmark and search entry stored in this workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {sampleCount > 0 && (
            <button
              type="button"
              onClick={onClearSampleBookmarks}
              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              Remove {sampleCount} sample {sampleCount === 1 ? 'link' : 'links'}
            </button>
          )}
          <button
            type="button"
            disabled={bookmarks.length === 0}
            title={bookmarks.length === 0 ? 'There are no saved bookmarks to delete.' : undefined}
            onClick={onRequestDeleteAll}
            className="btn-press inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete all saved data
          </button>
        </div>
      </section>
    </div>
  );
}
