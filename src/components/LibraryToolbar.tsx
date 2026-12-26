import { LibraryBulkActions, type LibraryBulkActionsProps } from './LibraryBulkActions';
import { LibraryFilterControls, type LibraryFilterControlsProps } from './LibraryFilterControls';

export type LibraryToolbarProps = LibraryFilterControlsProps & LibraryBulkActionsProps;

export function LibraryToolbar(props: LibraryToolbarProps) {
  return (
    <>
      <LibraryFilterControls {...props} />
      <LibraryBulkActions {...props} />
    </>
  );
}
