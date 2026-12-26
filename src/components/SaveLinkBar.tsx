import {
  AlertCircle,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Bookmark, SaveProgressStage } from '../types/bookmark';
import { extractUrlsFromText } from '../utils/captureUtils';
import { useImageLinkScanner } from '../hooks/useImageLinkScanner';
import { QuickSaveOptions } from './QuickSaveOptions';
import { SaveLinkStatus } from './SaveLinkStatus';
import { ImageLinkCapturePanel } from './ImageLinkCapturePanel';
import { BatchLinkCapturePanel } from './BatchLinkCapturePanel';
import { SaveLinkCaptureToolbar } from './SaveLinkCaptureToolbar';
import { SingleLinkCapturePanel } from './SingleLinkCapturePanel';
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
    isScanningImage,
    isDraggingImage,
    setIsDraggingImage,
    annotatedImageLinks,
    selectedImageUrlsToSave,
    resetImageScanState,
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
        <SaveLinkCaptureToolbar
          captureMode={captureMode}
          onToggleImageMode={() => setCaptureMode((mode) => mode === 'image' ? 'single' : 'image')}
          onToggleBatchMode={() => {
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
          onToggleOptions={() => setOptionsOpen((open) => !open)}
          canBatch={Boolean(onSaveBatchUrls)}
          optionsOpen={optionsOpen}
          hasExtras={hasExtras}
          selectedTagsCount={selectedTags.length}
          hasQuickNote={Boolean(quickNote.trim())}
        />

        <ImageLinkCapturePanel
          captureMode={captureMode}
          scanner={imageScanner}
          isOnline={isOnline}
          isProcessing={isProcessing}
          isDisabled={isDisabled}
          disabledReason={disabledReason}
          batchProgress={batchProgress}
          newImageLinksCount={newImageLinksCount}
        />
        {captureMode === 'batch' && (
          <BatchLinkCapturePanel
            batchText={batchText}
            onBatchTextChange={setBatchText}
            onPaste={handleImagePaste}
            isProcessing={isProcessing}
            isDisabled={isDisabled}
            disabledReason={disabledReason}
            batchProgress={batchProgress}
            isBatchProcessing={isBatchProcessing}
            newUrlCount={batchNewUrls.length}
            alreadySavedCount={batchAlreadySavedCount}
            invalidCount={parsedBatch.invalidTokens.length}
          />
        )}
        {captureMode !== 'batch' && (
          <SingleLinkCapturePanel
            urlInput={urlInput}
            onUrlChange={(value) => {
              setUrlInput(value);
              if (duplicateMatch) onDismissDuplicate();
            }}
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
            onBlur={() => setTouched(true)}
            autoFocus={autoFocusInput}
            isProcessing={isProcessing}
            isDisabled={isDisabled}
            disabledReason={disabledReason}
            showValidationError={Boolean(showValidationError)}
            validationError={showValidationError ? validation.error : undefined}
          />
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
