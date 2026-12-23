import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import type { Bookmark, SaveProgressStage } from '../types/bookmark';
import { extractLinksFromImage } from '../utils/api';
import { extractUrlsFromText } from '../utils/captureUtils';
import {
  extractClipboardImageFile,
  isSupportedImageFile,
  mergeExtractedLinksWithLibrary,
  prepareImageForExtraction,
  type PreparedImageScan,
} from '../utils/imageCapture';
import { validateAndPrepareUrl } from '../utils/urlUtils';

export interface SaveLinkOptions {
  note?: string;
  tags?: string[];
  silent?: boolean;
}

export interface BatchSaveProgress {
  current: number;
  total: number;
  currentDomain: string;
}

interface SaveLinkBarProps {
  stage: SaveProgressStage;
  stageMessage: string;
  duplicateMatch: Bookmark | null;
  availableTags: string[];
  existingNormalizedUrls?: Set<string>;
  batchProgress?: BatchSaveProgress | null;
  onDismissDuplicate: () => void;
  onViewDuplicate: (bookmark: Bookmark) => void;
  onSaveUrl: (rawUrl: string, options?: SaveLinkOptions) => Promise<boolean>;
  onSaveBatchUrls?: (urls: string[], options?: SaveLinkOptions) => Promise<boolean>;
  autoFocusInput?: boolean;
  isOnline?: boolean;
}

type CaptureMode = 'single' | 'batch' | 'image';

const PROGRESS_STEPS: Array<{ id: SaveProgressStage; label: string }> = [
  { id: 'fetching', label: 'Fetching metadata' },
  { id: 'saving', label: 'Saving bookmark' },
];

export function SaveLinkBar({
  stage,
  stageMessage,
  duplicateMatch,
  availableTags,
  existingNormalizedUrls,
  batchProgress,
  onDismissDuplicate,
  onViewDuplicate,
  onSaveUrl,
  onSaveBatchUrls,
  autoFocusInput = false,
  isOnline = true,
}: SaveLinkBarProps) {
  const [captureMode, setCaptureMode] = useState<CaptureMode>('single');
  const [urlInput, setUrlInput] = useState('');
  const [batchText, setBatchText] = useState('');
  const [touched, setTouched] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [quickNote, setQuickNote] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');

  // Photo / screenshot link scanner state
  const [preparedImage, setPreparedImage] = useState<PreparedImageScan | null>(null);
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [imageScanError, setImageScanError] = useState<string | null>(null);
  const [imageContext, setImageContext] = useState('');
  const [rawExtractedLinks, setRawExtractedLinks] = useState<
    Array<{
      url: string;
      domain: string;
      title: string;
      confidence: 'exact' | 'inferred';
      note: string;
    }>
  >([]);
  const [checkedNormalizedUrls, setCheckedNormalizedUrls] = useState<Set<string>>(new Set());
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanRequestIdRef = useRef(0);

  const isBatchProcessing = Boolean(batchProgress);
  const isProcessing =
    isBatchProcessing || stage === 'validating' || stage === 'fetching' || stage === 'saving';

  const parsedBatch = useMemo(() => extractUrlsFromText(batchText, 20), [batchText]);
  const batchNewUrls = useMemo(
    () =>
      parsedBatch.validUrls.filter(
        (u) => !existingNormalizedUrls || !existingNormalizedUrls.has(u.normalizedUrl)
      ),
    [parsedBatch.validUrls, existingNormalizedUrls]
  );
  const batchAlreadySavedCount = parsedBatch.validUrls.length - batchNewUrls.length;

  const annotatedImageLinks = useMemo(
    () => mergeExtractedLinksWithLibrary(rawExtractedLinks, existingNormalizedUrls),
    [rawExtractedLinks, existingNormalizedUrls]
  );

  const selectedImageUrlsToSave = useMemo(
    () =>
      annotatedImageLinks.filter(
        (item) => !item.alreadySaved && checkedNormalizedUrls.has(item.normalizedUrl)
      ),
    [annotatedImageLinks, checkedNormalizedUrls]
  );

  const validation = urlInput.trim() ? validateAndPrepareUrl(urlInput) : null;
  const showValidationError =
    captureMode === 'single' && touched && urlInput.trim().length > 0 && validation && !validation.valid;

  const isDisabled =
    captureMode === 'batch'
      ? isProcessing || batchNewUrls.length === 0
      : captureMode === 'image'
      ? isProcessing || isScanningImage || selectedImageUrlsToSave.length === 0
      : isProcessing || !urlInput.trim() || (validation !== null && !validation.valid);

  const disabledReason = isProcessing
    ? 'Saving in progress.'
    : captureMode === 'batch'
    ? batchNewUrls.length === 0
      ? 'Paste one or more new public URLs to save.'
      : undefined
    : captureMode === 'image'
    ? isScanningImage
      ? 'Scanning image for links...'
      : selectedImageUrlsToSave.length === 0
      ? 'Upload or paste a screenshot and select at least one new link to save.'
      : undefined
    : !urlInput.trim()
    ? 'Paste a webpage URL first to enable saving.'
    : validation && !validation.valid
    ? validation.error
    : undefined;

  const maxTagsReached = selectedTags.length >= 10;

  const resetImageScanState = () => {
    scanRequestIdRef.current += 1;
    setPreparedImage(null);
    setIsScanningImage(false);
    setImageScanError(null);
    setImageContext('');
    setRawExtractedLinks([]);
    setCheckedNormalizedUrls(new Set());
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const scanImageFile = async (file: File) => {
    const reqId = ++scanRequestIdRef.current;
    setCaptureMode('image');
    if (!isOnline) {
      setImageScanError(
        'You are currently offline. Screenshot link scanning needs an internet connection — switch to Single URL or Batch paste to save links offline.'
      );
      return;
    }
    setImageScanError(null);
    setImageContext('');
    setRawExtractedLinks([]);
    setCheckedNormalizedUrls(new Set());
    setIsScanningImage(true);
    if (duplicateMatch) onDismissDuplicate();

    try {
      const prepared = await prepareImageForExtraction(file);
      if (reqId !== scanRequestIdRef.current) return;
      setPreparedImage(prepared);

      const res = await extractLinksFromImage({
        mimeType: prepared.mimeType,
        base64Data: prepared.base64Data,
        fileName: prepared.fileName,
      });
      if (reqId !== scanRequestIdRef.current) return;

      setImageContext(res.detectedContext || '');

      if (res.status === 'unavailable' || res.status === 'error') {
        setImageScanError(res.reason || 'Could not extract links from this image.');
        return;
      }

      if (res.status === 'empty' || res.links.length === 0) {
        setImageScanError(
          res.reason || 'No public URLs or recognizable websites were found in this image.'
        );
        return;
      }

      const annotated = mergeExtractedLinksWithLibrary(res.links, existingNormalizedUrls);
      setRawExtractedLinks(res.links);
      const initialChecked = new Set<string>();
      for (const item of annotated) {
        if (!item.alreadySaved) {
          initialChecked.add(item.normalizedUrl);
        }
      }
      setCheckedNormalizedUrls(initialChecked);
    } catch (err) {
      if (reqId !== scanRequestIdRef.current) return;
      setImageScanError(
        err instanceof Error ? err.message : 'Could not read the selected image.'
      );
    } finally {
      if (reqId === scanRequestIdRef.current) {
        setIsScanningImage(false);
      }
    }
  };

  const scanImageFileRef = useRef(scanImageFile);
  scanImageFileRef.current = scanImageFile;

  useEffect(() => {
    if (captureMode !== 'image') return;
    const onWindowPaste = (e: globalThis.ClipboardEvent) => {
      if (isProcessing || isScanningImage) return;
      const target = e.target;
      if (target instanceof HTMLElement && target.closest('[role="dialog"]')) return;
      const imageFile = extractClipboardImageFile(e.clipboardData);
      if (imageFile) {
        e.preventDefault();
        void scanImageFileRef.current(imageFile);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [captureMode, isProcessing, isScanningImage]);

  const handleImagePaste = (e: ClipboardEvent<HTMLElement>): boolean => {
    const imageFile = extractClipboardImageFile(e.clipboardData);
    if (imageFile) {
      e.preventDefault();
      void scanImageFile(imageFile);
      return true;
    }
    return false;
  };

  const handleImageDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    if (isProcessing || isScanningImage) return;
    const dropped = Array.from(e.dataTransfer.files || []).find((f) => isSupportedImageFile(f));
    if (dropped) {
      void scanImageFile(dropped);
    } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      resetImageScanState();
      setCaptureMode('image');
      setImageScanError('Please drop a PNG, JPEG, WebP, or GIF image file.');
    }
  };

  const toggleSuggestedTag = (tag: string) => {
    setSelectedTags((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === tag.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== tag.toLowerCase());
      }
      if (prev.length >= 10) return prev;
      return [...prev, tag];
    });
  };

  const addCustomTag = () => {
    if (maxTagsReached) return;
    const cleaned = customTagInput.trim().replace(/\s+/g, ' ').slice(0, 36);
    if (!cleaned) return;
    if (!selectedTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setSelectedTags((prev) => [...prev, cleaned].slice(0, 10));
    }
    setCustomTagInput('');
  };

  const clearSharedExtras = () => {
    setQuickNote('');
    setSelectedTags([]);
    setCustomTagInput('');
    setOptionsOpen(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (captureMode === 'image') {
      if (!selectedImageUrlsToSave.length) return;
      const urls = selectedImageUrlsToSave.map((u) => u.url);
      const opts: SaveLinkOptions = {
        note: quickNote.trim() || undefined,
        tags: selectedTags.length ? selectedTags : undefined,
      };
      const ok =
        urls.length === 1
          ? await onSaveUrl(urls[0], opts)
          : onSaveBatchUrls
          ? await onSaveBatchUrls(urls, opts)
          : await onSaveUrl(urls[0], opts);
      if (ok) {
        resetImageScanState();
        setCaptureMode('single');
        clearSharedExtras();
      }
      return;
    }

    if (captureMode === 'batch') {
      if (!batchNewUrls.length || !onSaveBatchUrls) return;
      const ok = await onSaveBatchUrls(
        batchNewUrls.map((u) => u.url),
        {
          note: quickNote.trim() || undefined,
          tags: selectedTags.length ? selectedTags : undefined,
        }
      );
      if (ok) {
        setBatchText('');
        setCaptureMode('single');
        clearSharedExtras();
      }
      return;
    }

    setTouched(true);
    if (!urlInput.trim()) return;
    const check = validateAndPrepareUrl(urlInput);
    if (!check.valid) return;

    const saved = await onSaveUrl(check.url, {
      note: quickNote.trim() || undefined,
      tags: selectedTags.length ? selectedTags : undefined,
    });

    if (saved) {
      setUrlInput('');
      setTouched(false);
      clearSharedExtras();
    }
  };

  const activeStepIndex =
    stage === 'fetching' ? 0 : stage === 'saving' || stage === 'done' ? 1 : -1;

  const hasExtras = Boolean(quickNote.trim()) || selectedTags.length > 0;
  const newImageLinksCount = annotatedImageLinks.filter((l) => !l.alreadySaved).length;

  const labelTargetId =
    captureMode === 'batch'
      ? 'batch-url-input'
      : captureMode === 'image'
      ? 'image-scan-input'
      : 'save-url-input';

  const headingLabel =
    captureMode === 'batch'
      ? 'Batch save multiple links'
      : captureMode === 'image'
      ? 'Extract links from a photo or screenshot'
      : 'Save a new link';

  return (
    <div
      className={`rounded-2xl border bg-white dark:bg-[#12151C] p-4 transition-colors ${
        isDraggingImage
          ? 'border-[#2553D6] dark:border-[#4F7DF3] ring-2 ring-[#2553D6]/20 dark:ring-[#4F7DF3]/25'
          : 'border-[#E5E8EE] dark:border-white/[0.08]'
      }`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingImage(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingImage(false);
        }
      }}
      onDrop={handleImageDrop}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label
            htmlFor={labelTargetId}
            className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]"
          >
            {headingLabel}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (captureMode === 'image') {
                  setCaptureMode('single');
                } else {
                  setCaptureMode('image');
                }
              }}
              aria-pressed={captureMode === 'image'}
              className={`btn-press inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                captureMode === 'image'
                  ? 'text-[#2553D6] dark:text-[#84A5FA]'
                  : 'text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8]'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              {captureMode === 'image' ? 'Single URL' : 'From image'}
            </button>

            {onSaveBatchUrls && (
              <button
                type="button"
                onClick={() => {
                  if (captureMode !== 'batch') {
                    if (urlInput.trim()) {
                      setBatchText(urlInput);
                      setUrlInput('');
                    }
                    setCaptureMode('batch');
                  } else {
                    if (batchText.trim() && parsedBatch.validUrls.length <= 1) {
                      setUrlInput(parsedBatch.validUrls[0]?.url || '');
                    }
                    setCaptureMode('single');
                  }
                }}
                aria-pressed={captureMode === 'batch'}
                className={`btn-press inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                  captureMode === 'batch'
                    ? 'text-[#2553D6] dark:text-[#84A5FA]'
                    : 'text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                {captureMode === 'batch' ? 'Single URL' : 'Batch paste'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setOptionsOpen((open) => !open)}
              aria-expanded={optionsOpen}
              className="btn-press inline-flex items-center gap-1 text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] whitespace-nowrap"
            >
              <span>
                {hasExtras
                  ? `Note & tags (${selectedTags.length}${quickNote.trim() ? ' + note' : ''})`
                  : 'Add note or tags'}
              </span>
              {optionsOpen ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Hidden file input always mounted so switching or re-uploading stays seamless */}
        <input
          ref={fileInputRef}
          id="image-scan-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void scanImageFile(file);
          }}
        />

        {captureMode === 'image' ? (
          <div
            className="space-y-3"
            onPaste={(e) => {
              handleImagePaste(e);
            }}
          >
            {!preparedImage && !isScanningImage ? (
              <div className="space-y-2.5">
                {!isOnline && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      You are offline. Image link scanning requires an internet connection — use Single URL or Batch paste to save links offline.
                    </span>
                  </div>
                )}
                <div
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  aria-label="Upload or paste a screenshot or photo to extract links"
                  className={`cursor-pointer rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
                    isDraggingImage
                      ? 'border-[#2553D6] dark:border-[#4F7DF3] bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1]'
                      : 'border-[#CFD5E0] dark:border-white/15 bg-[#F7F8FA]/80 dark:bg-[#0B0D11]/70 hover:border-[#2553D6] dark:hover:border-[#4F7DF3]'
                  }`}
                >
                  <Upload
                    className="w-5 h-5 mx-auto text-[#2553D6] dark:text-[#7398F8] mb-2"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
                    Drop a photo or screenshot, click to browse, or press Ctrl+V / Cmd+V
                  </p>
                  <p className="mt-1 text-xs text-[#6B7585] dark:text-[#768092]">
                    Works with browser tabs, slides, terminal output, notes, or photos of screens (PNG, JPEG, WebP, GIF).
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-[#F7F8FA]/80 dark:bg-[#0B0D11]/70 p-3.5 space-y-3.5">
                {/* Preview & Scan Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {preparedImage ? (
                      <img
                        src={preparedImage.previewDataUrl}
                        alt="Uploaded screenshot preview"
                        className="w-16 h-12 rounded-lg object-cover border border-[#E5E8EE] dark:border-white/10 shrink-0 bg-white dark:bg-[#12151C]"
                      />
                    ) : (
                      <div className="w-16 h-12 rounded-lg border border-[#E5E8EE] dark:border-white/10 shrink-0 flex items-center justify-center bg-white dark:bg-[#12151C]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#2553D6]" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                        {preparedImage?.fileName || 'Preparing image...'}
                        {preparedImage?.width && preparedImage?.height
                          ? ` · ${preparedImage.width}×${preparedImage.height}`
                          : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] line-clamp-2">
                        {isScanningImage
                          ? 'Scanning image for visible URLs and websites...'
                          : imageContext || 'Scan complete'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isScanningImage || isProcessing}
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      Another image
                    </button>
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={resetImageScanState}
                      aria-label="Clear scanned image"
                      className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Scanning status */}
                {isScanningImage && (
                  <div
                    className="flex items-center gap-2 text-xs text-[#2553D6] dark:text-[#84A5FA]"
                    role="status"
                    aria-live="polite"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Reading image with AI vision to detect public links...</span>
                  </div>
                )}

                {/* Scan error or empty state */}
                {!isScanningImage && imageScanError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{imageScanError}</span>
                  </div>
                )}

                {/* Extracted links checklist */}
                {!isScanningImage && annotatedImageLinks.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
                        Found {annotatedImageLinks.length}{' '}
                        {annotatedImageLinks.length === 1 ? 'link' : 'links'}
                        {newImageLinksCount < annotatedImageLinks.length
                          ? ` (${annotatedImageLinks.length - newImageLinksCount} already saved)`
                          : ''}
                      </span>
                      {newImageLinksCount > 1 && (
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCheckedNormalizedUrls(
                                new Set(
                                  annotatedImageLinks
                                    .filter((l) => !l.alreadySaved)
                                    .map((l) => l.normalizedUrl)
                                )
                              );
                            }}
                            className="text-[#2553D6] dark:text-[#84A5FA] hover:underline"
                          >
                            Select all new
                          </button>
                          <button
                            type="button"
                            onClick={() => setCheckedNormalizedUrls(new Set())}
                            className="text-[#6B7585] dark:text-[#768092] hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06] rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] overflow-hidden">
                      {annotatedImageLinks.map((item) => {
                        const checked =
                          !item.alreadySaved && checkedNormalizedUrls.has(item.normalizedUrl);
                        return (
                          <label
                            key={item.normalizedUrl}
                            className={`flex items-start gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                              item.alreadySaved
                                ? 'opacity-65 cursor-default'
                                : 'cursor-pointer hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={item.alreadySaved || isProcessing}
                              checked={checked}
                              onChange={() => {
                                setCheckedNormalizedUrls((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(item.normalizedUrl)) {
                                    next.delete(item.normalizedUrl);
                                  } else {
                                    next.add(item.normalizedUrl);
                                  }
                                  return next;
                                });
                              }}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                item.alreadySaved
                                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : checked
                                  ? 'bg-[#2553D6] dark:bg-[#4F7DF3] border-[#2553D6] dark:border-[#4F7DF3] text-white'
                                  : 'border-[#CFD5E0] dark:border-white/20 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                                  {item.title}
                                </span>
                                <span aria-hidden="true" className="text-[#6B7585]">·</span>
                                <span className="text-[11px] text-[#6B7585] dark:text-[#768092]">
                                  {item.alreadySaved
                                    ? 'Already saved'
                                    : item.confidence === 'exact'
                                    ? 'Exact URL'
                                    : 'Identified site'}
                                </span>
                              </div>
                              <p className="mt-0.5 font-mono text-[11px] text-[#2553D6] dark:text-[#84A5FA] truncate">
                                {item.url}
                              </p>
                              {item.note && (
                                <p className="mt-0.5 text-[11px] text-[#6B7585] dark:text-[#768092]">
                                  {item.note}
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                        {batchProgress
                          ? `Saving ${batchProgress.current} of ${batchProgress.total} (${batchProgress.currentDomain})...`
                          : selectedImageUrlsToSave.length > 0
                          ? `${selectedImageUrlsToSave.length} selected to save with automatic AI summary & tags.`
                          : newImageLinksCount === 0
                          ? 'All detected links are already in your library.'
                          : 'Select one or more links above to save.'}
                      </p>

                      <button
                        type="submit"
                        disabled={isDisabled}
                        title={disabledReason}
                        className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {isProcessing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Saving
                          </>
                        ) : selectedImageUrlsToSave.length > 0 ? (
                          `Save ${selectedImageUrlsToSave.length} ${
                            selectedImageUrlsToSave.length === 1 ? 'Link' : 'Links'
                          }`
                        ) : (
                          'Save Links'
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : captureMode === 'batch' ? (
          <div className="space-y-2.5">
            <textarea
              id="batch-url-input"
              rows={3}
              disabled={isProcessing}
              value={batchText}
              onPaste={(e) => {
                handleImagePaste(e);
              }}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={'Paste multiple links (one per line, comma-separated, or copied from notes)...\nhttps://example.com/first\nhttps://example.com/second'}
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] placeholder:text-[#6B7585] dark:placeholder:text-[#656F80] focus:border-[#2553D6] dark:focus:border-[#4F7DF3] resize-y disabled:opacity-60"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                {batchProgress
                  ? `Saving ${batchProgress.current} of ${batchProgress.total} (${batchProgress.currentDomain})...`
                  : batchText.trim()
                  ? `${batchNewUrls.length} ready to save${
                      batchAlreadySavedCount > 0 ? ` · ${batchAlreadySavedCount} already saved` : ''
                    }${
                      parsedBatch.invalidTokens.length > 0
                        ? ` · ${parsedBatch.invalidTokens.length} invalid skipped`
                        : ''
                    }`
                  : 'Up to 20 URLs per batch. Tracking parameters and duplicates are removed automatically.'}
              </p>
              <button
                type="submit"
                disabled={isDisabled}
                title={disabledReason}
                className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {isBatchProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Saving batch
                  </>
                ) : batchNewUrls.length > 0 ? (
                  `Save ${batchNewUrls.length} ${batchNewUrls.length === 1 ? 'Link' : 'Links'}`
                ) : (
                  'Save Links'
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2
                className="w-4 h-4 text-[#6B7585] dark:text-[#768092] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="save-url-input"
                type="url"
                inputMode="url"
                autoFocus={autoFocusInput}
                disabled={isProcessing}
                value={urlInput}
                onPaste={(e) => {
                  if (handleImagePaste(e)) return;
                  if (!onSaveBatchUrls) return;
                  const pasted = e.clipboardData.getData('text');
                  if (pasted && extractUrlsFromText(pasted, 20).validUrls.length > 1) {
                    e.preventDefault();
                    setBatchText(pasted);
                    setCaptureMode('batch');
                  }
                }}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (duplicateMatch) onDismissDuplicate();
                }}
                onBlur={() => setTouched(true)}
                placeholder="https://example.com/article (or paste a screenshot)"
                aria-invalid={Boolean(showValidationError)}
                aria-describedby={showValidationError ? 'save-url-error' : 'save-url-hint'}
                className={`w-full rounded-xl border pl-10 pr-3.5 py-2.5 text-sm bg-[#F7F8FA] dark:bg-[#0B0D11] text-[#11141A] dark:text-[#F2F4F8] placeholder:text-[#6B7585] dark:placeholder:text-[#656F80] transition-colors disabled:opacity-60 ${
                  showValidationError
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-[#E5E8EE] dark:border-white/10 focus:border-[#2553D6] dark:focus:border-[#4F7DF3]'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={isDisabled}
              title={disabledReason}
              aria-label="Save Link"
              className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Saving
                </>
              ) : (
                'Save Link'
              )}
            </button>
          </div>
        )}

        {/* Optional quick note & tag picker */}
        {optionsOpen && (
          <div className="mt-4 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="quick-note-input"
                className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5"
              >
                Quick note (optional)
              </label>
              <textarea
                id="quick-note-input"
                rows={2}
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="Why are you saving this link?"
                className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-2 text-xs text-[#11141A] dark:text-[#F2F4F8] leading-relaxed resize-none"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="quick-tag-input"
                  className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]"
                >
                  Quick tags (optional)
                </label>
                {maxTagsReached && (
                  <span className="text-[11px] text-[#6B7585] dark:text-[#768092]">
                    10 tag limit reached
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  id="quick-tag-input"
                  type="text"
                  disabled={maxTagsReached}
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomTag();
                    }
                  }}
                  placeholder={maxTagsReached ? 'Remove a tag to add another' : 'Type a tag and press Enter'}
                  className="flex-1 min-w-0 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={addCustomTag}
                  disabled={maxTagsReached || !customTagInput.trim()}
                  title={
                    maxTagsReached
                      ? 'Up to 10 tags can be attached at save time.'
                      : !customTagInput.trim()
                      ? 'Type a tag name first.'
                      : undefined
                  }
                  className="btn-press inline-flex items-center gap-1 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Add
                </button>
              </div>

              {selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 px-2 py-0.5 text-xs text-[#2553D6] dark:text-[#84A5FA]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => toggleSuggestedTag(tag)}
                        aria-label={`Remove selected tag ${tag}`}
                        className="hover:text-rose-500"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {availableTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {availableTags.slice(0, 8).map((tag) => {
                    const isPicked = selectedTags.some((t) => t.toLowerCase() === tag.toLowerCase());
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={!isPicked && maxTagsReached}
                        onClick={() => toggleSuggestedTag(tag)}
                        aria-pressed={isPicked}
                        className={`btn-press rounded-md px-2 py-0.5 text-[11px] border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                          isPicked
                            ? 'border-[#2553D6] dark:border-[#4F7DF3] bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 text-[#2553D6] dark:text-[#84A5FA]'
                            : 'border-[#E5E8EE] dark:border-white/10 text-[#525C6B] dark:text-[#9DA5B4] hover:border-[#CFD5E0] dark:hover:border-white/20'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Validation / Helper copy */}
        {showValidationError ? (
          <p
            id="save-url-error"
            role="alert"
            className="mt-2 flex items-start gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{validation.error}</span>
          </p>
        ) : captureMode === 'single' && !isProcessing && !duplicateMatch && stage !== 'error' ? (
          <p id="save-url-hint" className="mt-2 text-xs text-[#6B7585] dark:text-[#768092]">
            {!isOnline
              ? 'Offline mode — links save directly to your local library and enrich automatically once you reconnect.'
              : urlInput.trim() === ''
              ? 'Paste a URL, multiple links, or a screenshot—cards appear immediately while AI summarizes them.'
              : 'Press Enter or click Save Link—your card appears immediately while AI enriches it.'}
          </p>
        ) : null}
      </form>

      {/* Instant save progress tracker */}
      {isProcessing && (
        <div
          className="mt-3 pt-3 border-t border-[#E5E8EE] dark:border-white/[0.06]"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {PROGRESS_STEPS.map((step, idx) => {
              const isDone = idx < activeStepIndex;
              const isCurrent = idx === activeStepIndex;
              return (
                <div
                  key={step.id}
                  className={`inline-flex items-center gap-1.5 ${
                    isDone
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : isCurrent
                      ? 'text-[#2553D6] dark:text-[#7398F8] font-medium'
                      : 'text-[#6B7585] dark:text-[#768092]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : isCurrent ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current opacity-40" aria-hidden="true" />
                  )}
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
          {stageMessage && (
            <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">{stageMessage}</p>
          )}
        </div>
      )}

      {/* Duplicate detection notice */}
      {duplicateMatch && (
        <div
          className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs"
          role="alert"
        >
          <div className="flex items-start gap-2 text-[#11141A] dark:text-[#F2F4F8]">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              This link is already saved as <strong className="font-semibold">{duplicateMatch.title}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewDuplicate(duplicateMatch)}
              className="btn-press px-3 py-1.5 rounded-lg font-medium text-amber-800 dark:text-amber-200 bg-amber-500/15 hover:bg-amber-500/25"
            >
              View existing
            </button>
            <button
              type="button"
              onClick={onDismissDuplicate}
              className="btn-press px-2.5 py-1.5 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/5 dark:hover:bg-white/5"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Save error banner */}
      {stage === 'error' && stageMessage && (
        <div
          role="alert"
          className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.07] px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{stageMessage}</span>
        </div>
      )}
    </div>
  );
}
