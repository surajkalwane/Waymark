import { useCallback, type Dispatch, type SetStateAction, type MouseEvent as ReactMouseEvent } from 'react';
import type { UserPreferences } from '../types/bookmark';

interface UseThemeTransitionOptions {
  theme: UserPreferences['theme'];
  setPreferences: Dispatch<SetStateAction<UserPreferences>>;
}

export function useThemeTransition({ theme, setPreferences }: UseThemeTransitionOptions) {
  const handleToggleThemeWithWipe = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>, explicitNext?: 'dark' | 'light') => {
      const nextTheme: 'dark' | 'light' =
        explicitNext ?? (theme === 'dark' ? 'light' : 'dark');
      if (nextTheme === theme) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const docWithVt = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };

      const applyTheme = () => {
        setPreferences((prev) => ({ ...prev, theme: nextTheme }));
        document.documentElement.classList.toggle('dark', nextTheme === 'dark');
      };

      if (prefersReduced || !docWithVt.startViewTransition) {
        applyTheme();
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = docWithVt.startViewTransition(applyTheme);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          // Graceful fallback when view transition is interrupted
        });
    },
    [theme, setPreferences]
  );

  return { handleToggleThemeWithWipe };
}
