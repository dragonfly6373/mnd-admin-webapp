import { Alert, ConfirmDialog, useNotify } from '@common/components/ui';
import { useRetireSurveyTemplate } from '../hooks/usePlatformSurveys.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';

/**
 * Retires one version of a survey template (backend E16-T15). Final: a retired version cannot be copied into a new survey;
 * surveys already copied keep working. A replay is a `409` ("nothing is active"), which reloads the list, so an unknown
 * outcome says to check the list before sending again.
 */
export function RetireTemplateDialog({ template, onClose }) {
  const retire = useRetireSurveyTemplate();
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(retire.error);
  const send = () =>
    retire.mutate(
      { code: template.code, version: template.version },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Template version retired' });
          onClose();
        },
        onError: (error) => {
          if (!isUnknownOutcome(error)) {
            notify({ tone: 'warning', title: 'Template not changed', body: describeSurveyFailure(error) });
            onClose();
          }
        },
      },
    );
  return (
    <ConfirmDialog open title={`Retire ${template.name}, version ${template.version}?`} tone="danger" confirmLabel={unknown ? 'Send again' : 'Retire'} pendingLabel="Retiring…" pending={retire.isPending} onConfirm={send} onCancel={onClose}>
      <div className="stack">
        <p>A retired version cannot start new surveys, and this cannot be undone. Surveys already started from it are not changed.</p>
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The version may or may not be retired. Send it again: if it was already retired, the list reloads and shows it.
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  );
}
