import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { NavSection } from '../types/bookmark';

interface UseWorkspaceNavigationOptions {
  mainScrollRef: MutableRefObject<HTMLDivElement | null>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  setVisibleLimit: Dispatch<SetStateAction<number>>;
  pageSize: number;
}

export function useWorkspaceNavigation({
  mainScrollRef,
  setSelectedIds,
  setVisibleLimit,
  pageSize,
}: UseWorkspaceNavigationOptions) {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const scrollPositionsRef = useRef<Partial<Record<NavSection, number>>>({});

  const navigateTo = useCallback(
    (section: NavSection) => {
      if (mainScrollRef.current) {
        scrollPositionsRef.current[activeNav] = mainScrollRef.current.scrollTop;
      }
      setActiveNav(section);
      setMobileMenuOpen(false);
      setSelectedIds([]);
      setVisibleLimit(pageSize);
      requestAnimationFrame(() => {
        if (mainScrollRef.current) {
          mainScrollRef.current.scrollTop = scrollPositionsRef.current[section] ?? 0;
        }
      });
    },
    [activeNav, mainScrollRef, setSelectedIds, setVisibleLimit, pageSize]
  );

  return {
    activeNav,
    setActiveNav,
    mobileMenuOpen,
    setMobileMenuOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    navigateTo,
  };
}
