import { useState } from 'react';
import { Alert, Button, Dialog, KeyValueList, useNotify } from '@common/components/ui';
import { useOpenSurveyResponse, useSetAnswerFeatured } from '../hooks/useSurveys.js';
import { describeSurveyFailure } from '../utils/survey-copy.js';

/**
 * One response with the respondent's name and contact. Asks first: every opening is audited, and the response lives
 * only in this dialog (a mutation that is never cached). Text answers can be featured for result links.
 */
export function ResponseDialog({ storeId, survey, summary, onClose }) {
  const open = useOpenSurveyResponse(storeId, survey.id);
  const feature = useSetAnswerFeatured(storeId, survey.id);
  const { notify } = useNotify();
  // Featured state set from this dialog; it wins over the flag read when the response was opened.
  const [changed, setChanged] = useState({});
  const response = open.data;
  const labelOf = (key) => survey.current?.questions?.find((q) => q.key === key)?.label?.[survey.current.defaultLocale] ?? key;
  const set = (answer, featured) => feature.mutate(
    { responseId: summary.id, questionKey: answer.questionKey, featured },
    {
      onSuccess: () => {
        setChanged((c) => ({ ...c, [answer.questionKey]: featured }));
        notify({ tone: 'success', title: featured ? 'Answer featured' : 'Answer removed from featured', body: featured ? 'It appears in links that include featured text, when enough people answered.' : undefined });
      },
      onError: (error) => notify({ tone: 'warning', title: 'Not changed', body: describeSurveyFailure(error) }),
    },
  );
  return (
    <Dialog open drawer title="Response" onClose={() => !open.isPending && onClose()} actions={(
      <>
        {!response && <Button variant="primary" pending={open.isPending} pendingLabel="Opening…" onClick={() => open.mutate(summary.id)}>Open response</Button>}
        <Button disabled={open.isPending} onClick={onClose}>{response ? 'Close' : 'Cancel'}</Button>
      </>
    )}
    >
      <div className="stack">
        {!response && <p>Opening a response shows the respondent's name and contact. It is recorded in the audit log with your name. Open it only to read or feature the answers.</p>}
        {open.error && <Alert tone="danger">{describeSurveyFailure(open.error)}</Alert>}
        {response && (
          <>
            <KeyValueList items={[
              { term: 'Name', value: response.name ?? 'Not given' },
              { term: response.contactType ?? 'Contact', value: response.contactValue ?? 'Not given' },
              { term: 'Version', value: String(response.surveyVersion) },
            ]}
            />
            <ul className="stack">
              {response.answers.map((a) => (
                <li key={a.questionKey} className="stack">
                  <strong>{labelOf(a.questionKey)}</strong>
                  <span>{a.text ?? (a.choices?.length ? a.choices.join(', ') : a.value ?? '')}</span>
                  {a.text != null && (() => {
                    // `featured` is absent on an older backend: then both buttons stay (both calls are safe to repeat).
                    const featured = changed[a.questionKey] ?? a.featured;
                    return (
                      <div className="inline">
                        {featured !== true && <Button disabled={feature.isPending} onClick={() => set(a, true)}>Feature this answer</Button>}
                        {featured !== false && <Button disabled={feature.isPending} onClick={() => set(a, false)}>Remove from featured</Button>}
                      </div>
                    );
                  })()}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Dialog>
  );
}
