import { ChevronDown, ChevronUp, ImagePlus, Layers } from 'lucide-react';

type CaptureMode = 'single' | 'batch' | 'image';

interface SaveLinkCaptureToolbarProps {
  captureMode: CaptureMode;
  onToggleImageMode: () => void;
  onToggleBatchMode: () => void;
  onToggleOptions: () => void;
  canBatch: boolean;
  optionsOpen: boolean;
  hasExtras: boolean;
  selectedTagsCount: number;
  hasQuickNote: boolean;
}

export function SaveLinkCaptureToolbar({
  captureMode,
  onToggleImageMode,
  onToggleBatchMode,
  onToggleOptions,
  canBatch,
  optionsOpen,
  hasExtras,
  selectedTagsCount,
  hasQuickNote,
}: SaveLinkCaptureToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
      <label
        htmlFor={captureMode === 'batch' ? 'batch-url-input' : captureMode === 'image' ? 'image-scan-input' : 'save-url-input'}
        className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]"
      >
        {captureMode === 'batch'
          ? 'Batch save multiple links'
          : captureMode === 'image'
          ? 'Extract links from a photo or screenshot'
          : 'Save a new link'}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleImageMode}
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

        {canBatch && (
          <button
            type="button"
            onClick={onToggleBatchMode}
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
          onClick={onToggleOptions}
          aria-expanded={optionsOpen}
          className="btn-press inline-flex items-center gap-1 text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] whitespace-nowrap"
        >
          <span>
            {hasExtras
              ? `Note & tags (${selectedTagsCount}${hasQuickNote ? ' + note' : ''})`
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
  );
}
