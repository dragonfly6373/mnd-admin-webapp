import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import {
  Alert,
  Button,
  Card,
  DateText,
  ErrorState,
  FormActions,
  FormErrorSummary,
  LoadingState,
  Select,
  TextInput,
  UnsavedChangesPrompt,
  useNotify,
  useUnsavedChanges,
} from '@common/components/ui';
import { AccessDeniedPage, StepUpCancelledError } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { usePayeeAccount, useSavePayeeAccount } from '../hooks/usePayeeAccount.js';
import { usePaymentAccess } from '../hooks/usePayments.js';
import { ACCOUNT_NAME_MAX, ACCOUNT_NUMBER_MAX, bankOptions, bodyFrom, checkDraft, draftFrom, normalizeHolderName, sameAsSaved } from '../utils/payee-form.js';

// Failures about the values sent: shown in the summary and next to the field.
const FORM_KINDS = new Set(['validation', 'unprocessable', 'conflict']);
const fieldIds = { bankBin: 'payee-bank', accountNumber: 'payee-number', accountName: 'payee-name' };
const labels = { bankBin: 'Bank', accountNumber: 'Account number', accountName: 'Account holder name' };

function PayeeForm({ storeId, payee }) {
  const saved = payee.account;
  const [draft, setDraft] = useState(() => draftFrom(saved));
  const [tried, setTried] = useState(false);
  const save = useSavePayeeAccount(storeId);
  const { notify } = useNotify();

  const body = bodyFrom(draft);
  const problems = checkDraft(draft);
  // A save spends a step-up proof even when nothing changed, so an unchanged account cannot be saved.
  const dirty = !sameAsSaved(draft, saved);
  const blocker = useUnsavedChanges(dirty && !save.isPending);

  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  // Kept stable between renders so the summary takes focus once per failure.
  const summaryError = useMemo(() => {
    if (formError) return { formErrors: formError.formErrors, fieldErrors: formError.fieldErrors };
    const local = tried ? checkDraft(draft) : {};
    const fieldErrors = Object.fromEntries(Object.entries(local).map(([field, message]) => [field, [message]]));
    return Object.keys(fieldErrors).length ? { formErrors: [], fieldErrors } : null;
  }, [formError, tried, draft]);
  const fieldError = (name) => summaryError?.fieldErrors?.[name];
  const options = useMemo(() => bankOptions(saved), [saved]);
  const normalizedName = normalizeHolderName(draft.accountName);

  const edit = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (save.error) save.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    setTried(true);
    if (!dirty || Object.keys(problems).length) return;
    save.mutate(body, {
      onSuccess: (answer) => {
        setDraft(draftFrom(answer.account));
        setTried(false);
        notify({ tone: 'success', title: 'Payee account saved', body: 'It applies to new orders only.' });
      },
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' });
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Payee account">
      {serverError && !formError && <ErrorState error={serverError} />}
      <FormErrorSummary error={summaryError} fieldIds={fieldIds} labels={labels} />

      <Card title="Who buyers pay">
        <p>{payee.consentNotice}</p>
        <p className="field-help">
          {saved ? (
            <>Saved account last changed <DateText value={saved.updatedAt} dateStyle="medium" timeStyle="short" />.</>
          ) : (
            'No payee account is saved yet, so buyers cannot pay this store by bank transfer.'
          )}
        </p>
      </Card>

      <Card title="Bank account">
        <fieldset className="stack fieldset--plain" disabled={save.isPending}>
          <legend className="visually-hidden">Bank account</legend>
          <Select id={fieldIds.bankBin} label="Bank" required options={options} value={draft.bankBin} onChange={(e) => edit({ bankBin: e.target.value })} error={fieldError('bankBin')} />
          <TextInput
            id={fieldIds.accountNumber}
            label="Account number"
            required
            autoComplete="off"
            inputMode="text"
            maxLength={ACCOUNT_NUMBER_MAX}
            help={`Letters and digits only, up to ${ACCOUNT_NUMBER_MAX} characters.`}
            value={draft.accountNumber}
            onChange={(e) => edit({ accountNumber: e.target.value })}
            error={fieldError('accountNumber')}
          />
          <TextInput
            id={fieldIds.accountName}
            label="Account holder name"
            required
            autoComplete="off"
            maxLength={ACCOUNT_NAME_MAX * 2}
            help="Saved in capital letters without accents, as banks show it."
            value={draft.accountName}
            onChange={(e) => edit({ accountName: e.target.value })}
            error={fieldError('accountName')}
          />
          {normalizedName && normalizedName !== draft.accountName && (
            <p className="field-help" data-testid="payee-name-preview">
              Will be saved as <strong>{normalizedName}</strong>
            </p>
          )}
        </fieldset>
        <Alert tone="info" title="Saving needs verification.">
          Changing the account asks you to confirm it is you. Orders already placed keep the account they were given.
        </Alert>
      </Card>

      <FormActions>
        <Button type="submit" variant="primary" icon="content-save-outline" disabled={!dirty} pending={save.isPending} pendingLabel="Saving…">
          Save payee account
        </Button>
        <Button disabled={!dirty || save.isPending} onClick={() => { setDraft(draftFrom(saved)); setTried(false); save.reset(); }}>
          Discard changes
        </Button>
      </FormActions>
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}

function Payee({ storeId }) {
  const { canManage } = usePaymentAccess();
  const payee = usePayeeAccount(storeId);
  if (!canManage || payee.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (payee.isPending) return <LoadingState label="Loading the payee account…" />;
  if (payee.error) return <ErrorState error={payee.error} onRetry={() => payee.refetch()} />;
  return <PayeeForm storeId={storeId} payee={payee.data} />;
}

/**
 * /settings/stall/payee: the bank account a direct VietQR payment goes to (TASK-048, backend E07-T18). Reading and
 * writing both need `payment.manage` in the current store; a write needs a step-up proof. Nothing is masked or cached.
 */
export function PayeeAccountPage() {
  return <RequireStore>{(storeId) => <Payee key={storeId} storeId={storeId} />}</RequireStore>;
}

export default PayeeAccountPage;
