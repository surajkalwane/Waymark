import { useEffect, type Dispatch, type SetStateAction } from 'react';

interface UseGlobalKeyboardShortcutsOptions {
  isAuthenticated: boolean;
  hasConfirmation: boolean;
  mobileMenuOpen: boolean;
  commandPaletteOpen: boolean;
  synthesisOpen: boolean;
  hasEditingBookmark: boolean;
  hasReaderBookmark: boolean;
  setCommandPaletteOpen: Dispatch<SetStateAction<boolean>>;
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>;
}

export function useGlobalKeyboardShortcuts({
  isAuthenticated,
  hasConfirmation,
  mobileMenuOpen,
  commandPaletteOpen,
  synthesisOpen,
  hasEditingBookmark,
  hasReaderBookmark,
  setCommandPaletteOpen,
  setMobileMenuOpen,
}: UseGlobalKeyboardShortcutsOptions) {
  useEffect(() => {
    if (!isAuthenticated) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (hasConfirmation) return;
        event.preventDefault();
        setCommandPaletteOpen((open) => !open);
      } else if (
        event.key === 'Escape' &&
        mobileMenuOpen &&
        !hasConfirmation &&
        !commandPaletteOpen &&
        !synthesisOpen &&
        !hasEditingBookmark &&
        !hasReaderBookmark
      ) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAuthenticated,
    hasConfirmation,
    mobileMenuOpen,
    commandPaletteOpen,
    synthesisOpen,
    hasEditingBookmark,
    hasReaderBookmark,
    setCommandPaletteOpen,
    setMobileMenuOpen,
  ]);
}
