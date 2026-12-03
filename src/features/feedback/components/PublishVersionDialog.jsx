import { Alert, ConfirmDialog } from '@common/components/ui';
import { isUnknownOutcome } from '../utils/survey-copy.js';

/**
 * The last step before a question list is published as a new version (TASK-034). It says what happens to the answers
 * already collected: the earlier version and its responses stay as they are, and new respondents get the new version.
 * A publish is not replay-safe, so after an unknown outcome the only action is to look at the version list; the page
 * decides from the reloaded survey whether the version exists.
 */
export function PublishVersionDialog({ survey, nextVersion, publish, checking, notPublished, onPublish, onCheck, onClose }) {
  const unknown = isUnknownOutcome(publish.error);
  const first = (survey.currentVersion ?? 0) === 0;
  const previous = nextVersion - 1;
  return (
    <ConfirmDialog
      open
      tone="primary"
      title={first ? 'Publish the first version?' : `Publish version ${nextVersion}?`}
      confirmLabel={unknown ? 'Check the version list' : first ? 'Publish version 1' : `Publish version ${nextVersion}`}
      pendingLabel={unknown ? 'Checking…' : 'Publishing…'}
      pending={publish.isPending || checking}
      onConfirm={unknown ? onCheck : onPublish}
      onCancel={onClose}
    >
      <div className="stack">
        {first ? (
          <p>This publishes version 1 with the questions you wrote and makes the survey active. A published version cannot be edited: to change it later you publish a new version.</p>
        ) : (
          <>
            <p>This publishes <strong>version {nextVersion}</strong> with the questions on this screen. Respondents who start from now on get version {nextVersion}.</p>
            <p>Version {previous} stays as it is, with its answers{survey.responseCount > 0 ? ` (${survey.responseCount} response${survey.responseCount === 1 ? '' : 's'} in this survey)` : ''}. Results can be read for each version, so old answers keep their meaning.</p>
          </>
        )}
        {publish.error && !unknown && <p className="text-muted">The server refused it. Check the message on the page.</p>}
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            Version {nextVersion} may or may not have been published, and publishing again could create one more version. Check the version list first: nothing is sent again until you have.
          </Alert>
        )}
        {notPublished && !unknown && <Alert tone="info" live="polite">Version {nextVersion} is not in the version list, so nothing was published. You can publish again.</Alert>}
      </div>
    </ConfirmDialog>
  );
}
