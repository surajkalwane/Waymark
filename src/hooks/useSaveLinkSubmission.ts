import { useCallback, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { SaveLinkOptions } from '../components/SaveLinkBar';
import { validateAndPrepareUrl } from '../utils/urlUtils';

type CaptureMode = 'single' | 'batch' | 'image';

interface UrlItem {
  url: string;
}

interface UseSaveLinkSubmissionOptions {
  captureMode: CaptureMode;
  urlInput: string;
  batchNewUrls: UrlItem[];
  selectedImageUrlsToSave: UrlItem[];
  quickNote: string;
  selectedTags: string[];
  onSaveUrl: (rawUrl: string, options?: SaveLinkOptions) => Promise<boolean>;
  onSaveBatchUrls?: (urls: string[], options?: SaveLinkOptions) => Promise<boolean>;
  resetImageScanState: () => void;
  setCaptureMode: Dispatch<SetStateAction<CaptureMode>>;
  setBatchText: Dispatch<SetStateAction<string>>;
  setUrlInput: Dispatch<SetStateAction<string>>;
  setTouched: Dispatch<SetStateAction<boolean>>;
  setQuickNote: Dispatch<SetStateAction<string>>;
  setSelectedTags: Dispatch<SetStateAction<string[]>>;
  setQuickOptionsResetKey: Dispatch<SetStateAction<number>>;
  setOptionsOpen: Dispatch<SetStateAction<boolean>>;
}

export function useSaveLinkSubmission({
  captureMode,
  urlInput,
  batchNewUrls,
  selectedImageUrlsToSave,
  quickNote,
  selectedTags,
  onSaveUrl,
  onSaveBatchUrls,
  resetImageScanState,
  setCaptureMode,
  setBatchText,
  setUrlInput,
  setTouched,
  setQuickNote,
  setSelectedTags,
  setQuickOptionsResetKey,
  setOptionsOpen,
}: UseSaveLinkSubmissionOptions) {
  const clearSharedExtras = useCallback(() => {
    setQuickNote('');
    setSelectedTags([]);
    setQuickOptionsResetKey((key) => key + 1);
    setOptionsOpen(false);
  }, [setQuickNote, setSelectedTags, setQuickOptionsResetKey, setOptionsOpen]);

  const handleSubmit = useCallback(async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (captureMode === 'image') {
      if (!selectedImageUrlsToSave.length) return;
      const urls = selectedImageUrlsToSave.map((item) => item.url);
      const options: SaveLinkOptions = {
        note: quickNote.trim() || undefined,
        tags: selectedTags.length ? selectedTags : undefined,
      };
      const saved =
        urls.length === 1
          ? await onSaveUrl(urls[0], options)
          : onSaveBatchUrls
          ? await onSaveBatchUrls(urls, options)
          : await onSaveUrl(urls[0], options);

      if (saved) {
        resetImageScanState();
        setCaptureMode('single');
        clearSharedExtras();
      }
      return;
    }

    if (captureMode === 'batch') {
      if (!batchNewUrls.length || !onSaveBatchUrls) return;
      const saved = await onSaveBatchUrls(
        batchNewUrls.map((item) => item.url),
        {
          note: quickNote.trim() || undefined,
          tags: selectedTags.length ? selectedTags : undefined,
        }
      );

      if (saved) {
        setBatchText('');
        setCaptureMode('single');
        clearSharedExtras();
      }
      return;
    }

    setTouched(true);
    if (!urlInput.trim()) return;
    const checked = validateAndPrepareUrl(urlInput);
    if (!checked.valid) return;

    const saved = await onSaveUrl(checked.url, {
      note: quickNote.trim() || undefined,
      tags: selectedTags.length ? selectedTags : undefined,
    });

    if (saved) {
      setUrlInput('');
      setTouched(false);
      clearSharedExtras();
    }
  }, [
    captureMode,
    selectedImageUrlsToSave,
    quickNote,
    selectedTags,
    onSaveUrl,
    onSaveBatchUrls,
    resetImageScanState,
    setCaptureMode,
    clearSharedExtras,
    batchNewUrls,
    setBatchText,
    setTouched,
    urlInput,
    setUrlInput,
  ]);

  return { handleSubmit };
}
