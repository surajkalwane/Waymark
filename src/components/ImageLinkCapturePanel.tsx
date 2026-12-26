import { AlertCircle, Loader2, RefreshCw, Upload, X } from 'lucide-react';
import type { useImageLinkScanner } from '../hooks/useImageLinkScanner';

type CaptureMode = 'single' | 'batch' | 'image';
type ImageScannerState = ReturnType<typeof useImageLinkScanner>;
import { ImageLinkResultsChecklist } from './ImageLinkResultsChecklist';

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

                {!isScanningImage && annotatedImageLinks.length > 0 && (
                  <ImageLinkResultsChecklist
                    links={annotatedImageLinks}
                    checkedNormalizedUrls={checkedNormalizedUrls}
                    newLinksCount={newImageLinksCount}
                    selectedCount={selectedImageUrlsToSave.length}
                    isProcessing={isProcessing}
                    isDisabled={isDisabled}
                    disabledReason={disabledReason}
                    batchProgress={batchProgress}
                    onSelectAllNew={() => {
                      setCheckedNormalizedUrls(
                        new Set(
                          annotatedImageLinks
                            .filter((link) => !link.alreadySaved)
                            .map((link) => link.normalizedUrl)
                        )
                      );
                    }}
                    onClearSelection={() => setCheckedNormalizedUrls(new Set())}
                    onToggleSelection={(normalizedUrl) => {
                      setCheckedNormalizedUrls((prev) => {
                        const next = new Set(prev);
                        if (next.has(normalizedUrl)) {
                          next.delete(normalizedUrl);
                        } else {
                          next.add(normalizedUrl);
                        }
                        return next;
                      });
                    }}
                  />
                )}
              </div>
            )}
          </div>
        
      ) : null}
    </>
  );
}
