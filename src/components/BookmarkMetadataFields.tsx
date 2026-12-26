import { RefreshCw } from 'lucide-react';
import {
  ALL_CONTENT_TYPES,
  CONTENT_TYPE_LABELS,
  type ContentTypeCategory,
} from '../types/bookmark';

interface BookmarkMetadataFieldsProps {
  title: string;
  summary: string;
  contentType: ContentTypeCategory;
  isRead: boolean;
  isReanalyzing: boolean;
  onTitleChange: (value: string) => void;
  onSummaryChange: (value: string) => void;
  onContentTypeChange: (value: ContentTypeCategory) => void;
  onReadStatusChange: (isRead: boolean) => void;
  onReanalyze: () => void;
}

export function BookmarkMetadataFields({
  title,
  summary,
  contentType,
  isRead,
  isReanalyzing,
  onTitleChange,
  onSummaryChange,
  onContentTypeChange,
  onReadStatusChange,
  onReanalyze,
}: BookmarkMetadataFieldsProps) {
  return (
    <>
      <div>
        <label htmlFor="bm-title" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
          Title
        </label>
        <input
          id="bm-title"
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="bm-type" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
            Content type
          </label>
          <select
            id="bm-type"
            value={contentType}
            onChange={(e) => onContentTypeChange(e.target.value as ContentTypeCategory)}
            className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
          >
            {ALL_CONTENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {CONTENT_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bm-status" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
            Reading status
          </label>
          <select
            id="bm-status"
            value={isRead ? 'read' : 'unread'}
            onChange={(e) => onReadStatusChange(e.target.value === 'read')}
            className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
          >
            <option value="unread">Unread (Reading List)</option>
            <option value="read">Read</option>
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label htmlFor="bm-summary" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]">
            Summary
          </label>
          <button
            type="button"
            onClick={onReanalyze}
            disabled={isReanalyzing}
            className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isReanalyzing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isReanalyzing ? 'Analyzing webpage...' : 'Re-analyze with AI'}
          </button>
        </div>
        <textarea
          id="bm-summary"
          rows={3}
          value={summary}
          onChange={(e) => onSummaryChange(e.target.value)}
          placeholder="Write or refine a short summary of what this link covers..."
          className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] leading-relaxed focus:border-[#2553D6] dark:focus:border-[#4F7DF3] resize-y"
        />
      </div>
    </>
  );
}
