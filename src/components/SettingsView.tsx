import { useEffect, useState } from 'react';
import type { Bookmark, UserPreferences, WorkspaceUser } from '../types/bookmark';
import type { ServerHealthResponse } from '../utils/api';
import { LibraryBackupSection } from './LibraryBackupSection';
import { BookmarkletSettingsSection } from './BookmarkletSettingsSection';
import { AIProcessingSettingsSection } from './AIProcessingSettingsSection';
import { ThemePreferenceSection } from './ThemePreferenceSection';
import { WorkspaceProfileSection } from './WorkspaceProfileSection';
import { PrivacyDataSection } from './PrivacyDataSection';
import { OfflineAccessSection } from './OfflineAccessSection';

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
  const [displayName, setDisplayName] = useState(user.name);
  useEffect(() => {
    setDisplayName(user.name);
  }, [user.id, user.name]);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">Settings</h2>
        <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
          Manage appearance, AI processing defaults, library backups, and local workspace privacy.
        </p>
      </div>

      <OfflineAccessSection
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        isSyncingOffline={isSyncingOffline}
        onSyncPendingOffline={onSyncPendingOffline}
      />

      <AIProcessingSettingsSection
        serverHealth={serverHealth}
        preferences={preferences}
        onUpdatePreferences={onUpdatePreferences}
      />

      <ThemePreferenceSection
        theme={preferences.theme}
        onToggleThemeWithWipe={onToggleThemeWithWipe}
      />

            <LibraryBackupSection
        bookmarks={bookmarks}
        onImportFileContent={onImportFileContent}
        onImportError={onImportError}
      />

      <BookmarkletSettingsSection onCopyText={onCopyText} />

      <WorkspaceProfileSection
        user={user}
        displayName={displayName}
        onDisplayNameChange={setDisplayName}
        onUpdateUserName={onUpdateUserName}
        onSignOut={onSignOut}
      />

            <PrivacyDataSection
        bookmarks={bookmarks}
        onClearSampleBookmarks={onClearSampleBookmarks}
        onRequestDeleteAll={onRequestDeleteAll}
      />

    </div>
  );
}
