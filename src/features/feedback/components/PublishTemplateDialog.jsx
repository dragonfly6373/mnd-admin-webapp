import { Alert, ConfirmDialog } from '@common/components/ui';
import { isUnknownOutcome } from '../utils/survey-copy.js';

/**
 * Confirms publishing a template or a new version of one (TASK-034 slice 4). Stores copy a template's newest active
 * version; surveys already copied do not change. Publishing is not replay-safe (a replay makes the next version), so after
 * an unknown outcome the only action is to look at the template list.
 */
export function PublishTemplateDialog({ code, nextVersion, publish, checking, notPublished, onPublish, onCheck, onClose }) {
  const unknown = isUnknownOutcome(publish.error);
  const label = nextVersion === 1 ? `Publish template ${code}` : `Publish version ${nextVersion}`;
  return (
    <ConfirmDialog open tone="primary" title={`${label}?`} confirmLabel={unknown ? 'Check the template list' : label} pendingLabel={unknown ? 'Checking…' : 'Publishing…'} pending={publish.isPending || checking} onConfirm={unknown ? onCheck : onPublish} onCancel={onClose}>
      <div className="stack">
        <p>
          Stores can start new surveys from {nextVersion === 1 ? 'this template' : `version ${nextVersion}`} as soon as it is published.
          {nextVersion > 1 && ` Version ${nextVersion - 1} stays in the list until you retire it, and surveys already copied from any version do not change.`}
          {' '}A published version cannot be edited.
        </p>
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The template may or may not have been published, and publishing again could create one more version. Check the template list first: nothing is sent again until you have.
          </Alert>
        )}
        {notPublished && !unknown && <Alert tone="info" live="polite">It is not in the template list, so nothing was published. You can publish again.</Alert>}
      </div>
    </ConfirmDialog>
  );
}
