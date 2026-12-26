import { AlertCircle, Check, Loader2, RefreshCw, Upload, X } from 'lucide-react';
import type { useImageLinkScanner } from '../hooks/useImageLinkScanner';

type CaptureMode = 'single' | 'batch' | 'image';
type ImageScannerState = ReturnType<typeof useImageLinkScanner>;

interface ImageLinkCapturePanelProps {
  captureMode: CaptureMode;
  scanner: ImageScannerState;
  isOnline: boolean;
  isProcessing: boolean;
  isDisabled: boolean;
  disabledReason?: string;
  batchProgress?: { current: number; total: number; currentDomain: string } | null;
  newImageLinksCount: number;
}

export function ImageLinkCapturePanel({
  captureMode,
  scanner,
  isOnline,
  isProcessing,
  isDisabled,
  disabledReason,
  batchProgress,
  newImageLinksCount,
}: ImageLinkCapturePanelProps) {
  const {
    preparedImage,
    isScanningImage,
    imageScanError,
    imageContext,
    checkedNormalizedUrls,
    setCheckedNormalizedUrls,
    isDraggingImage,
    fileInputRef,
    annotatedImageLinks,
    selectedImageUrlsToSave,
    resetImageScanState,
    scanImageFile,
    handleImagePaste,
  } = scanner;

  return (
    <>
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
        
      ) : null}
    </>
  );
}
