import { ArrowRight, Bookmark as BookmarkIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { WorkspaceUser } from '../types/bookmark';
import { slugifyWorkspaceId } from '../utils/storage';

interface WorkspaceAuthScreenProps {
  knownWorkspaces: WorkspaceUser[];
  onSignIn: (user: WorkspaceUser) => void;
}

export function WorkspaceAuthScreen({
  knownWorkspaces,
  onSignIn,
}: WorkspaceAuthScreenProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter your name or workspace label to open a library.');
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address or leave the email label blank.');
      return;
    }
    setError(null);
    const cleanEmail = trimmedEmail || `${slugifyWorkspaceId(name)}@local-device`;
    const user: WorkspaceUser = {
      id: slugifyWorkspaceId(trimmedEmail || name.trim()),
      name: name.trim(),
      email: cleanEmail,
      signedInAt: new Date().toISOString(),
    };
    onSignIn(user);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#0B0D11]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] p-7 space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 text-[#11141A] dark:text-[#F2F4F8] font-semibold text-lg font-display">
            <BookmarkIcon className="w-5 h-5 text-[#2553D6] dark:text-[#4F7DF3]" aria-hidden="true" />
            <span>Waymark</span>
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Open your bookmark workspace
          </h1>
          <p className="mt-1.5 text-sm text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed">
            Your saved links remain private on this device. Choose an existing workspace or open a new one.
          </p>
        </div>

        {knownWorkspaces.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B7585] dark:text-[#768092]">
              Saved workspaces
            </p>
            <div className="space-y-1.5">
              {knownWorkspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSignIn({ ...ws, signedInAt: new Date().toISOString() })}
                  className="btn-press w-full flex items-center justify-between gap-3 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-3 text-left hover:bg-[#F7F8FA] dark:hover:bg-[#171B24] transition-colors"
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                      {ws.name}
                    </span>
                    <span className="block text-xs text-[#6B7585] dark:text-[#768092] truncate font-mono">
                      {ws.email}
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6B7585] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08]">
          <div>
            <label htmlFor="auth-name" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Workspace or display name
            </label>
            <input
              id="auth-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Research Library"
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8]"
            />
          </div>

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Email label (optional)
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-press w-full rounded-xl py-2.5 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4]"
          >
            Continue to library
          </button>
        </form>
      </div>
    </div>
  );
}
