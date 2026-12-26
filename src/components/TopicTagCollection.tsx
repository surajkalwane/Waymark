import {
  ArrowRight,
  Check,
  Hash,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatRelativeDate } from '../utils/urlUtils';
import type { TopicSummary } from '../utils/topicSummaries';

interface TopicTagCollectionProps {
  topics: TopicSummary[];
  onSelectTopic: (topic: string) => void;
  onRenameTag: (oldName: string, newName: string) => void;
  onDeleteTag: (tagName: string) => void;
}

export function TopicTagCollection({
  topics,
  onSelectTopic,
  onRenameTag,
  onDeleteTag,
}: TopicTagCollectionProps) {
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  return (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                Topic tags
              </h2>
              <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
                Click any topic to view its links, or rename tags inline across your library.
              </p>
            </div>
            <p className="text-xs font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
              {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
            </p>
          </div>
  
          {topics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CFD5E0] dark:border-white/15 bg-white dark:bg-[#12151C] px-6 py-12 text-center">
              <Hash className="w-7 h-7 mx-auto text-[#6B7585] dark:text-[#768092] mb-2.5" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                No topics discovered yet
              </h3>
              <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto">
                Save a few links from the Dashboard and Waymark will automatically group them by topic here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {topics.map((topic) => {
                const isEditing = editingTag === topic.name;
                return (
                  <div
                    key={topic.name}
                    className="group flex flex-col rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 hover:border-[#CFD5E0] dark:hover:border-white/[0.16] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const cleaned = renameDraft.trim();
                            if (cleaned && cleaned !== topic.name) {
                              onRenameTag(topic.name, cleaned);
                            }
                            setEditingTag(null);
                          }}
                          className="flex items-center gap-1.5 flex-1 min-w-0"
                        >
                          <input
                            type="text"
                            autoFocus
                            aria-label={`Rename topic ${topic.name}`}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-[#2553D6] dark:border-[#4F7DF3] bg-[#F7F8FA] dark:bg-[#0B0D11] px-2.5 py-1 text-sm text-[#11141A] dark:text-[#F2F4F8]"
                          />
                          <button
                            type="submit"
                            aria-label="Confirm rename"
                            className="btn-press p-1.5 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel rename"
                            onClick={() => setEditingTag(null)}
                            className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:bg-black/5 dark:hover:bg-white/5"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectTopic(topic.name)}
                          className="text-left text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors truncate"
                        >
                          {topic.name}
                        </button>
                      )}
  
                      {!isEditing && (
                        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTag(topic.name);
                              setRenameDraft(topic.name);
                            }}
                            aria-label={`Rename ${topic.name}`}
                            title="Rename topic across library"
                            className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTag(topic.name)}
                            aria-label={`Remove topic ${topic.name} from all bookmarks`}
                            title="Remove tag from all bookmarks"
                            className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
  
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                      <span>
                        {topic.count} {topic.count === 1 ? 'link' : 'links'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{topic.unreadCount} unread</span>
                      <span aria-hidden="true">·</span>
                      <span>Active {formatRelativeDate(topic.lastSavedAt)}</span>
                    </div>
  
                    <ul className="mt-3.5 space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
                      {topic.sampleTitles.map((title, idx) => (
                        <li key={`${topic.name}-${idx}-${title}`} className="truncate">
                          {title}
                        </li>
                      ))}
                    </ul>
  
                    <div className="mt-auto pt-4">
                      <button
                        type="button"
                        onClick={() => onSelectTopic(topic.name)}
                        className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                      >
                        Browse {topic.name}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
  );
}
