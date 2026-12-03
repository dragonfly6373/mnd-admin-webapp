import { useState } from 'react';
import { Alert, Button, Drawer, useNotify } from '@common/components/ui';
import { isPlatformScope } from '../utils/scope.js';
import { settingsChanged, settingsDraft, toUpdateBody, validateSettings } from '../utils/survey-settings.js';
import { describeSurveyFailure, isUnknownOutcome } from '../utils/survey-copy.js';
import { useUpdateSurvey } from '../hooks/useSurveys.js';
import { SurveySettingsFields } from './SurveySettingsFields.jsx';

/**
 * Edits a survey's settings (backend `PATCH`, TASK-034 slice 1). Sends the settings `version` on screen and only the
 * changed fields. A 409 (stale or closed) closes the drawer and the survey reloads. A replay after it applied is a 409,
 * so an unknown outcome locks the form and says to check the settings first.
 */
export function SurveySettingsDrawer({ storeId, survey, onClose }) {
  const [draft, setDraft] = useState(() => settingsDraft(survey));
  const [shown, setShown] = useState(false);
  const update = useUpdateSurvey(storeId, survey.id);
  const { notify } = useNotify();
  const platform = isPlatformScope(storeId);
  const errors = validateSettings(draft, { platform, mode: 'edit', saved: survey });
  const changed = settingsChanged(draft, survey);
  const unknown = isUnknownOutcome(update.error);
  const submit = (event) => {
    event.preventDefault();
    setShown(true);
    if (Object.keys(errors).length || !changed) return;
    update.mutate(toUpdateBody(draft, survey), {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Settings saved' });
        onClose();
      },
      onError: (error) => {
        if (error?.kind === 'conflict' || error?.kind === 'not-found') {
          notify({ tone: 'warning', title: 'Settings not saved', body: describeSurveyFailure(error) });
          onClose();
        }
      },
    });
  };
  return (
    <Drawer open title="Edit settings" onClose={() => !update.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <p className="text-muted">When it is sent and who it is for cannot be changed after the survey is created. Settings apply to the whole survey, not to one version.</p>
        <SurveySettingsFields draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} errors={shown ? errors : {}} platform={platform} mode="edit" disabled={update.isPending || unknown} />
        {update.error && !unknown && update.error.kind !== 'conflict' && <Alert tone="danger" live="assertive">{describeSurveyFailure(update.error)}</Alert>}
        {unknown && (
          <Alert tone="warning" live="assertive" title="No answer from the server.">
            The settings may or may not have been saved, and sending them again would be refused as out of date if they were. Close this panel: the survey reloads and shows what is saved.
          </Alert>
        )}
        <div className="inline">
          {!unknown && <Button type="submit" variant="primary" pending={update.isPending} pendingLabel="Saving…" disabled={!changed}>Save settings</Button>}
          <Button onClick={onClose} disabled={update.isPending}>{unknown ? 'Close' : 'Cancel'}</Button>
        </div>
      </form>
    </Drawer>
  );
}
