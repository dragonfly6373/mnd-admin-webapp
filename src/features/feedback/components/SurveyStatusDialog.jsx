import { Alert, ConfirmDialog, useNotify } from '@common/components/ui';
import { useChangeSurveyStatus } from '../hooks/useSurveys.js';
import { describeSurveyFailure, isUnknownOutcome, MOVE_TEXT, SURVEY_STATUS } from '../utils/survey-copy.js';

/**
 * Confirms a pause, resume or close (backend E16-T08). The body carries the settings `version` on screen, so a stale
 * screen is a 409 and the survey reloads. A replay of an applied move is a 400, which the reload then explains, so an
 * unknown outcome tells the person to check the status before sending it again.
 */
export function SurveyStatusDialog({ storeId, survey, move, onClose }) {
  const change = useChangeSurveyStatus(storeId, survey.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(change.error);
  const send = () =>
    change.mutate(
      { version: survey.version, status: move.to },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: `Survey ${SURVEY_STATUS[move.to].label.toLowerCase()}` });
          onClose();
        },
        onError: (error) => {
          if (!isUnknownOutcome(error)) {
            notify({ tone: 'warning', title: 'Survey not changed', body: describeSurveyFailure(error) });
            onClose();
          }
        },
      },
    );
  return (
    <ConfirmDialog open title={`${move.label}: ${survey.name}?`} tone={move.tone} confirmLabel={unknown ? 'Send again' : move.label} pendingLabel="Sending…" pending={change.isPending} onConfirm={send} onCancel={onClose}>
      <div className="stack">
        <p>{MOVE_TEXT[move.to]}</p>
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The change may or may not have been made. Send it again: if it was already applied, the survey reloads and shows its status.
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  );
}
