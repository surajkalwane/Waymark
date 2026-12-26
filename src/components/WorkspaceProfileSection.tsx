import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { WorkspaceUser } from '../types/bookmark';

interface WorkspaceProfileSectionProps {
  user: WorkspaceUser;
  onUpdateUserName: (name: string) => void;
  onSignOut: () => void;
}

export function WorkspaceProfileSection({
  user,
  onUpdateUserName,
  onSignOut,
}: WorkspaceProfileSectionProps) {
  const [displayName, setDisplayName] = useState(user.name);

  useEffect(() => {
    setDisplayName(user.name);
  }, [user.id, user.name]);

  return (
      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Workspace profile
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Your bookmarks are stored privately in this browser under your active workspace ({user.email}). Signing out preserves all saved data.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (displayName.trim()) onUpdateUserName(displayName.trim());
          }}
          className="flex flex-col sm:flex-row gap-2.5 sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="ws-display-name" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Display name
            </label>
            <input
              id="ws-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-[#11141A] dark:text-[#F2F4F8]"
            />
          </div>
          <button
            type="submit"
            disabled={!displayName.trim() || displayName.trim() === user.name}
            title={!displayName.trim() ? 'Display name cannot be empty.' : 'Change your display name to save.'}
            className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            Update name
          </button>
        </form>

        <div className="pt-2">
          <button
            type="button"
            onClick={onSignOut}
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out / switch workspace
          </button>
        </div>
      </section>
  );
}
