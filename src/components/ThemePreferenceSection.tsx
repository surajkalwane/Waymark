import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { UserPreferences } from '../types/bookmark';

interface ThemePreferenceSectionProps {
  theme: UserPreferences['theme'];
  onToggleThemeWithWipe: (
    event: MouseEvent<HTMLButtonElement>,
    next: 'dark' | 'light'
  ) => void;
}

export function ThemePreferenceSection({
  theme,
  onToggleThemeWithWipe,
}: ThemePreferenceSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">Appearance</h3>
        <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
          Choose your preferred workspace theme.
        </p>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-[#F1F3F7] dark:bg-[#0B0D11] border border-[#E5E8EE] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={(event) => onToggleThemeWithWipe(event, 'dark')}
          aria-pressed={theme === 'dark'}
          className={`btn-press inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            theme === 'dark'
              ? 'bg-[#171B24] text-white shadow-sm'
              : 'text-[#525C6B] hover:text-[#11141A]'
          }`}
        >
          <Moon className="w-3.5 h-3.5" aria-hidden="true" />
          Dark theme
        </button>
        <button
          type="button"
          onClick={(event) => onToggleThemeWithWipe(event, 'light')}
          aria-pressed={theme === 'light'}
          className={`btn-press inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
            theme === 'light'
              ? 'bg-white text-[#11141A] shadow-sm'
              : 'text-[#9DA5B4] hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5" aria-hidden="true" />
          Light theme
        </button>
      </div>
    </section>
  );
}
