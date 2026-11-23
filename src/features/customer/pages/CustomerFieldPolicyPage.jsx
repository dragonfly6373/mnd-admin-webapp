import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import {
  Alert,
  Button,
  Card,
  DateText,
  EmptyState,
  ErrorState,
  FormActions,
  FormErrorSummary,
  LoadingState,
  Switch,
  UnsavedChangesPrompt,
  useNotify,
  useUnsavedChanges,
} from '@common/components/ui';
import { AccessDeniedPage, StepUpCancelledError } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { useCustomerAccess } from '../hooks/useCustomers.js';
import { useCustomerFieldPolicy, useSaveCustomerFieldPolicy } from '../hooks/useCustomerFieldPolicy.js';
import { POLICY_FIELDS, policyDraft, samePolicy, withPolicyFlag } from '../utils/customer-copy.js';

// Failures about the chosen flags: shown in the error summary and next to the switch.
const FORM_KINDS = new Set(['validation', 'unprocessable', 'conflict']);
const fieldIds = Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, `field-policy-${f.key}`]));
const labels = Object.fromEntries(POLICY_FIELDS.map((f) => [f.key, f.label]));
const CONTACT_LABELS = POLICY_FIELDS.filter((f) => f.contact).map((f) => f.label.toLowerCase());

function PolicyForm({ storeId, policy, canEdit }) {
  const [draft, setDraft] = useState(() => policyDraft(policy));
  const save = useSaveCustomerFieldPolicy(storeId);
  const { notify } = useNotify();

  // A save consumes a step-up proof even when nothing changed, so an unchanged policy cannot be saved.
  const dirty = canEdit && !samePolicy(draft, policy);
  const blocker = useUnsavedChanges(dirty && !save.isPending);

  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  // Kept stable between renders so the summary takes focus once per failure.
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: formError.fieldErrors }, [formError]);
  const locked = !canEdit || save.isPending;

  const discard = () => {
    setDraft(policyDraft(policy));
    save.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!dirty) return;
    save.mutate(draft, {
      onSuccess: (saved) => {
        setDraft(policyDraft(saved));
        notify({ tone: 'success', title: 'Customer field policy saved' });
      },
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' });
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Customer field policy">
      {!canEdit && (
        <Alert tone="info" title="View only.">
          Only a platform administrator can change which customer fields this store's staff see.
        </Alert>
      )}
      {/* Access, verification and infrastructure failures; a rejected policy goes to the summary below. */}
      {serverError && !formError && <ErrorState error={serverError} />}
      <FormErrorSummary error={summaryError} fieldIds={fieldIds} labels={labels} />

      <Card title="Always shown">
        <p>
          Staff with the customer read permission always see a customer's name, company, account type, date added,
          this store's groups, and first and last order dates. Customer metadata is never shown.
        </p>
        <p className="field-help">
          {policy.updatedAt ? (
            <>Policy last changed <DateText value={policy.updatedAt} dateStyle="medium" timeStyle="short" />.</>
          ) : (
            'No policy has been saved for this store yet, so staff see these fields only.'
          )}
        </p>
      </Card>

      <Card title="Also shown in this store">
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Fields shown to this store's staff</legend>
          {POLICY_FIELDS.map((field) => (
            <Switch
              key={field.key}
              id={fieldIds[field.key]}
              label={field.label}
              help={field.help}
              checked={draft[field.key]}
              disabled={Boolean(field.requires && !draft[field.requires])}
              onChange={(event) => setDraft((d) => withPolicyFlag(d, field.key, event.target.checked))}
              error={summaryError?.fieldErrors?.[field.key]}
            />
          ))}
        </fieldset>
        <p className="field-help">
          Contact fields ({CONTACT_LABELS.join(', ')}) are shown in full only to staff with the customer contact
          permission in this store, and each full view is recorded in the audit log. Other staff see them masked.
        </p>
      </Card>

      {canEdit && (
        <FormActions>
          <Button type="submit" variant="primary" icon="content-save-outline" disabled={!dirty} pending={save.isPending} pendingLabel="Saving…">
            Save policy
          </Button>
          <Button disabled={!dirty || save.isPending} onClick={discard}>Discard changes</Button>
        </FormActions>
      )}
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}

function FieldPolicy({ storeId }) {
  const policy = useCustomerFieldPolicy(storeId);
  const { canManageFieldPolicy } = useCustomerAccess();
  if (policy.isPending) return <LoadingState label="Loading the customer field policy…" />;
  if (policy.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (policy.error?.kind === 'not-found') {
    return (
      <EmptyState title="Store not found">
        <p className="text-muted">This store is no longer active, so it has no customer field policy.</p>
      </EmptyState>
    );
  }
  if (policy.error) return <ErrorState error={policy.error} onRetry={() => policy.refetch()} />;
  return <PolicyForm storeId={storeId} policy={policy.data} canEdit={canManageFieldPolicy} />;
}

/**
 * /settings/customer-fields: which customer fields beyond the base set the current store's staff see (TASK-010,
 * backend E06-T12 OD3, OD6). Readable with `customer.read` or the platform code; only the platform code edits it.
 */
export function CustomerFieldPolicyPage() {
  return <RequireStore>{(storeId) => <FieldPolicy key={storeId} storeId={storeId} />}</RequireStore>;
}

export default CustomerFieldPolicyPage;
