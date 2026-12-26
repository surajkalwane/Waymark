import type { ComponentProps } from 'react';
import { BookmarkModal } from './BookmarkModal';
import { CommandPalette } from './CommandPalette';
import { ConfirmDialog } from './ConfirmDialog';
import { ReaderDrawer } from './ReaderDrawer';
import { SynthesisBriefModal } from './SynthesisBriefModal';
import { ToastHost, type ToastItem } from './ToastHost';
import type { ConfirmationState } from '../hooks/useBookmarkCollectionActions';

interface AppOverlayLayerProps {
  commandPalette: ComponentProps<typeof CommandPalette>;
  readerDrawer: ComponentProps<typeof ReaderDrawer>;
  synthesisBrief: ComponentProps<typeof SynthesisBriefModal>;
  bookmarkModal: ComponentProps<typeof BookmarkModal>;
  confirmation: ConfirmationState | null;
  onConfirm: () => void;
  onCancelConfirmation: () => void;
  toasts: ToastItem[];
  onDismissToast: (id: string) => void;
}

export function AppOverlayLayer({
  commandPalette,
  readerDrawer,
  synthesisBrief,
  bookmarkModal,
  confirmation,
  onConfirm,
  onCancelConfirmation,
  toasts,
  onDismissToast,
}: AppOverlayLayerProps) {
  return (
    <>
      <CommandPalette {...commandPalette} />
      <ReaderDrawer {...readerDrawer} />
      <SynthesisBriefModal {...synthesisBrief} />
      <BookmarkModal {...bookmarkModal} />
      <ConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title || ''}
        description={confirmation?.description || ''}
        confirmLabel={confirmation?.confirmLabel || 'Delete'}
        onConfirm={onConfirm}
        onCancel={onCancelConfirmation}
      />
      <ToastHost toasts={toasts} onDismiss={onDismissToast} />
    </>
  );
}
