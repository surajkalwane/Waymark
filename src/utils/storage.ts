import type {
  Bookmark,
  SearchHistoryItem,
  SmartTopicGroup,
  UserPreferences,
  WorkspaceUser,
} from '../types/bookmark';
import { buildStarterBookmarks } from '../data/starterBookmarks';

const ACTIVE_USER_KEY = 'waymark:active-user:v1';
const USERS_KEY = 'waymark:workspaces:v1';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  autoAnalyze: true,
  enableSemanticSearch: true,
  defaultViewMode: 'grid',
  defaultSort: 'newest',
};

function workspaceKey(workspaceId: string, suffix: string): string {
  return `waymark:ws:${workspaceId}:${suffix}:v1`;
}

export function getDefaultWorkspaceUser(): WorkspaceUser {
  return {
    id: 'local-default',
    name: 'Personal Library',
    email: 'local@this-device',
    signedInAt: new Date().toISOString(),
  };
}

export function slugifyWorkspaceId(emailOrName: string): string {
  const cleaned = emailOrName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'local-default';
}

export function loadActiveUser(): WorkspaceUser | null {
  try {
    const raw = localStorage.getItem(ACTIVE_USER_KEY);
    if (raw === 'signed-out') return null;
    if (!raw) {
      const def = getDefaultWorkspaceUser();
      localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(def));
      return def;
    }
    return JSON.parse(raw) as WorkspaceUser;
  } catch {
    return getDefaultWorkspaceUser();
  }
}

export function saveActiveUser(user: WorkspaceUser | null): void {
  try {
    if (!user) {
      localStorage.setItem(ACTIVE_USER_KEY, 'signed-out');
      return;
    }
    localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    const known = loadKnownWorkspaces();
    const exists = known.find((u) => u.id === user.id);
    if (!exists) {
      localStorage.setItem(USERS_KEY, JSON.stringify([user, ...known].slice(0, 10)));
    } else {
      const updated = known.map((u) => (u.id === user.id ? user : u));
      localStorage.setItem(USERS_KEY, JSON.stringify(updated));
    }
  } catch {
    // Ignore storage quota issues for profile metadata
  }
}

export function loadKnownWorkspaces(): WorkspaceUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [getDefaultWorkspaceUser()];
    const parsed = JSON.parse(raw) as WorkspaceUser[];
    return Array.isArray(parsed) && parsed.length ? parsed : [getDefaultWorkspaceUser()];
  } catch {
    return [getDefaultWorkspaceUser()];
  }
}

export function loadBookmarks(workspaceId: string): Bookmark[] {
  try {
    const initializedFlag = localStorage.getItem(workspaceKey(workspaceId, 'init'));
    const raw = localStorage.getItem(workspaceKey(workspaceId, 'bookmarks'));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as Bookmark[];
    }
    if (!initializedFlag && workspaceId === 'local-default') {
      const starter = buildStarterBookmarks();
      saveBookmarks(workspaceId, starter);
      localStorage.setItem(workspaceKey(workspaceId, 'init'), '1');
      return starter;
    }
    localStorage.setItem(workspaceKey(workspaceId, 'init'), '1');
    return [];
  } catch {
    return [];
  }
}

export function saveBookmarks(workspaceId: string, bookmarks: Bookmark[]): boolean {
  const key = workspaceKey(workspaceId, 'bookmarks');
  try {
    localStorage.setItem(key, JSON.stringify(bookmarks));
    localStorage.setItem(workspaceKey(workspaceId, 'init'), '1');
    return true;
  } catch {
    // Quota fallback: drop embedding vectors to preserve bookmark records safely
    try {
      const stripped = bookmarks.map((b) => ({ ...b, embedding: null }));
      localStorage.setItem(key, JSON.stringify(stripped));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadPreferences(workspaceId: string): UserPreferences {
  try {
    const raw = localStorage.getItem(workspaceKey(workspaceId, 'prefs'));
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(workspaceId: string, prefs: UserPreferences): void {
  try {
    localStorage.setItem(workspaceKey(workspaceId, 'prefs'), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSearchHistory(workspaceId: string): SearchHistoryItem[] {
  try {
    const raw = localStorage.getItem(workspaceKey(workspaceId, 'searches'));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SearchHistoryItem[]).slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveSearchHistory(workspaceId: string, items: SearchHistoryItem[]): void {
  try {
    localStorage.setItem(workspaceKey(workspaceId, 'searches'), JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSmartGroups(workspaceId: string): SmartTopicGroup[] {
  try {
    const raw = localStorage.getItem(workspaceKey(workspaceId, 'smart-groups'));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SmartTopicGroup[]) : [];
  } catch {
    return [];
  }
}

export function saveSmartGroups(workspaceId: string, groups: SmartTopicGroup[]): void {
  try {
    localStorage.setItem(workspaceKey(workspaceId, 'smart-groups'), JSON.stringify(groups));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearWorkspaceData(workspaceId: string): void {
  try {
    localStorage.setItem(workspaceKey(workspaceId, 'bookmarks'), JSON.stringify([]));
    localStorage.setItem(workspaceKey(workspaceId, 'searches'), JSON.stringify([]));
    localStorage.setItem(workspaceKey(workspaceId, 'smart-groups'), JSON.stringify([]));
    localStorage.setItem(workspaceKey(workspaceId, 'init'), '1');
  } catch {
    // Ignore
  }
}
