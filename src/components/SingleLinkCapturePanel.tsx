import type { ClipboardEvent } from 'react';
import { Link2, Loader2 } from 'lucide-react';

interface SingleLinkCapturePanelProps {
  urlInput: string;
  onUrlChange: (value: string) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onBlur: () => void;
  autoFocus: boolean;
  isProcessing: boolean;
  isDisabled: boolean;
  disabledReason?: string;
  showValidationError: boolean;
  validationError?: string;
}

export function SingleLinkCapturePanel({
  urlInput,
  onUrlChange,
  onPaste,
  onBlur,
  autoFocus,
  isProcessing,
  isDisabled,
  disabledReason,
  showValidationError,
}: SingleLinkCapturePanelProps) {
  return (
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
          autoFocus={autoFocus}
          disabled={isProcessing}
          value={urlInput}
          onPaste={onPaste}
          onChange={(e) => onUrlChange(e.target.value)}
          onBlur={onBlur}
          placeholder="https://example.com/article (or paste a screenshot)"
          aria-invalid={showValidationError}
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
  );
}
