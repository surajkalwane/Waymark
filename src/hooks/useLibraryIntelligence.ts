import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, SmartTopicGroup, SynthesisBrief } from '../types/bookmark';
import { clusterLibraryTopics, synthesizeComparisonBrief } from '../utils/api';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

type SynthesisState = {
  open: boolean;
  sourceLabel: string;
  bookmarks: Bookmark[];
  status: 'idle' | 'loading' | 'ok' | 'unavailable' | 'insufficient' | 'error';
  brief: SynthesisBrief | null;
  errorMessage: string | null;
};

interface UseLibraryIntelligenceOptions {
  bookmarks: Bookmark[];
  isOnline: boolean;
  addToast: AddToast;
  setSmartGroups: Dispatch<SetStateAction<SmartTopicGroup[]>>;
}

const initialSynthesisState: SynthesisState = {
  open: false,
  sourceLabel: '',
  bookmarks: [],
  status: 'idle',
  brief: null,
  errorMessage: null,
};

export function useLibraryIntelligence({
  bookmarks,
  isOnline,
  addToast,
  setSmartGroups,
}: UseLibraryIntelligenceOptions) {
  const synthesisRequestIdRef = useRef(0);
  const groupingRequestIdRef = useRef(0);
  const [synthesisState, setSynthesisState] = useState<SynthesisState>(initialSynthesisState);
  const [isClustering, setIsClustering] = useState(false);
  const [clusterError, setClusterError] = useState<string | null>(null);

  const clearClusterError = useCallback(() => setClusterError(null), []);

  const cancelSynthesis = useCallback(() => {
    synthesisRequestIdRef.current += 1;
    setSynthesisState((prev) => ({ ...prev, open: false }));
  }, []);

  const openSynthesisBrief = useCallback(
    async (targetBookmarks: Bookmark[], sourceLabel: string, focusPrompt?: string) => {
      const requestId = ++synthesisRequestIdRef.current;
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

      const result = await synthesizeComparisonBrief(capped, focusPrompt);
      if (requestId !== synthesisRequestIdRef.current) return;

      setSynthesisState((prev) => ({
        ...prev,
        status: result.status,
        brief: result.brief,
        errorMessage: result.reason || null,
      }));
    },
    [isOnline]
  );

  const handleGenerateSmartGroups = useCallback(async () => {
    if (!isOnline) {
      setClusterError('Smart grouping requires an internet connection.');
      return;
    }
    if (bookmarks.length < 2) return;

    const requestId = ++groupingRequestIdRef.current;
    setIsClustering(true);
    setClusterError(null);

    const result = await clusterLibraryTopics(bookmarks);
    if (requestId !== groupingRequestIdRef.current) return;

    setIsClustering(false);
    if (result.status === 'ok' && result.groups.length > 0) {
      setSmartGroups(result.groups);
      addToast('success', `Generated ${result.groups.length} smart groups`);
    } else {
      setClusterError(result.reason || 'Could not generate smart groups right now.');
    }
  }, [bookmarks, isOnline, addToast, setSmartGroups]);

  const resetIntelligence = useCallback(() => {
    synthesisRequestIdRef.current += 1;
    groupingRequestIdRef.current += 1;
    setSynthesisState(initialSynthesisState);
    setIsClustering(false);
    setClusterError(null);
  }, []);

  return {
    cancelSynthesis,
    clearClusterError,
    clusterError,
    handleGenerateSmartGroups,
    isClustering,
    openSynthesisBrief,
    resetIntelligence,
    synthesisState,
  };
}
