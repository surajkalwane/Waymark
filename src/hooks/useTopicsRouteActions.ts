import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, NavSection, SmartTopicGroup } from '../types/bookmark';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseTopicsRouteActionsOptions {
  bookmarksById: Map<string, Bookmark>;
  navigateTo: (section: NavSection) => void;
  setFilterTopic: Dispatch<SetStateAction<string>>;
  setActiveSmartGroupId: Dispatch<SetStateAction<string | null>>;
  resetFilters: () => void;
  openSynthesisBrief: (bookmarks: Bookmark[], sourceLabel: string) => Promise<void>;
  setSmartGroups: Dispatch<SetStateAction<SmartTopicGroup[]>>;
  clearClusterError: () => void;
  addToast: AddToast;
}

export function useTopicsRouteActions({
  bookmarksById,
  navigateTo,
  setFilterTopic,
  setActiveSmartGroupId,
  resetFilters,
  openSynthesisBrief,
  setSmartGroups,
  clearClusterError,
  addToast,
}: UseTopicsRouteActionsOptions) {
  const onSelectTopic = useCallback(
    (topic: string) => {
      setActiveSmartGroupId(null);
      setFilterTopic(topic);
      navigateTo('all');
    },
    [navigateTo, setActiveSmartGroupId, setFilterTopic]
  );

  const onSelectSmartGroup = useCallback(
    (group: SmartTopicGroup) => {
      resetFilters();
      setActiveSmartGroupId(group.id);
      navigateTo('all');
    },
    [navigateTo, resetFilters, setActiveSmartGroupId]
  );

  const onSynthesizeGroup = useCallback(
    (group: SmartTopicGroup) => {
      const groupBookmarks = group.bookmarkIds
        .map((id) => bookmarksById.get(id))
        .filter((bookmark): bookmark is Bookmark => Boolean(bookmark));
      void openSynthesisBrief(groupBookmarks, group.name);
    },
    [bookmarksById, openSynthesisBrief]
  );

  const onClearSmartGroups = useCallback(() => {
    setSmartGroups([]);
    setActiveSmartGroupId(null);
    clearClusterError();
    addToast('info', 'Smart groups cleared');
  }, [addToast, clearClusterError, setActiveSmartGroupId, setSmartGroups]);

  return {
    onSelectTopic,
    onSelectSmartGroup,
    onSynthesizeGroup,
    onClearSmartGroups,
  };
}
