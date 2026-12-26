import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Layers,
  Link2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Bookmark, SaveProgressStage } from '../types/bookmark';
import { extractUrlsFromText } from '../utils/captureUtils';
import { useImageLinkScanner } from '../hooks/useImageLinkScanner';
import { QuickSaveOptions } from './QuickSaveOptions';
import { SaveLinkStatus } from './SaveLinkStatus';
import { ImageLinkCapturePanel } from './ImageLinkCapturePanel';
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
  const [quickOptionsResetKey, setQuickOptionsResetKey] = useState(0);

  const isBatchProcessing = Boolean(batchProgress);
  const isProcessing =
    isBatchProcessing || stage === 'validating' || stage === 'fetching' || stage === 'saving';

  const imageScanner = useImageLinkScanner({
    captureMode,
    isProcessing,
    isOnline,
    existingNormalizedUrls,
    duplicateMatch,
    onDismissDuplicate,
    onImageScan: () => setCaptureMode('image'),
  });

  const {
    preparedImage,
    isScanningImage,
    imageScanError,
    imageContext,
    checkedNormalizedUrls,
    setCheckedNormalizedUrls,
    isDraggingImage,
    setIsDraggingImage,
    fileInputRef,
    annotatedImageLinks,
    selectedImageUrlsToSave,
    resetImageScanState,
    scanImageFile,
    handleImagePaste,
    handleImageDrop,
  } = imageScanner;

  const parsedBatch = useMemo(() => extractUrlsFromText(batchText, 20), [batchText]);
  const batchNewUrls = useMemo(
    () =>
      parsedBatch.validUrls.filter(
        (u) => !existingNormalizedUrls || !existingNormalizedUrls.has(u.normalizedUrl)
      ),
    [parsedBatch.validUrls, existingNormalizedUrls]
  );
  const batchAlreadySavedCount = parsedBatch.validUrls.length - batchNewUrls.length;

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

  const clearSharedExtras = () => {
    setQuickNote('');
    setSelectedTags([]);
    setQuickOptionsResetKey((key) => key + 1);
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

        <ImageLinkCapturePanel
          captureMode={captureMode}
          scanner={imageScanner}
          isOnline={isOnline}
          isProcessing={isProcessing}
          isDisabled={isDisabled}
          disabledReason={disabledReason}
          batchProgress={batchProgress}
          newImageLinksCount={newImageLinksCount}
        /> : captureMode === 'batch' ? (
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
          <QuickSaveOptions
            resetKey={quickOptionsResetKey}
            quickNote={quickNote}
            onQuickNoteChange={setQuickNote}
            selectedTags={selectedTags}
            onSelectedTagsChange={setSelectedTags}
            availableTags={availableTags}
          />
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

      <SaveLinkStatus
        isProcessing={isProcessing}
        activeStepIndex={activeStepIndex}
        stage={stage}
        stageMessage={stageMessage}
        duplicateMatch={duplicateMatch}
        onViewDuplicate={onViewDuplicate}
        onDismissDuplicate={onDismissDuplicate}
      />
    </div>
  );
}
