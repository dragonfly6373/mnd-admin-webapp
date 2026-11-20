import { ConfirmDialog } from './ConfirmDialog.jsx';

/**
 * Asks before leaving a page with unsaved changes. `blocker` comes from `useUnsavedChanges(dirty)`.
 * Focus starts on "Keep editing", the safe choice.
 */
export function UnsavedChangesPrompt({ blocker, title = 'Discard unsaved changes?', children }) {
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={title}
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    >
      {children ?? 'Your changes on this page have not been saved. If you leave now, they are lost.'}
    </ConfirmDialog>
  );
}
