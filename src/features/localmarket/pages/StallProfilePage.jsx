import { useMemo, useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  DateText,
  EmptyState,
  ErrorState,
  FormActions,
  FormErrorSummary,
  KeyValueList,
  LinkButton,
  LoadingState,
  StatusBadge,
  TextInput,
  UnsavedChangesPrompt,
  useNotify,
  useUnsavedChanges,
} from '@common/components/ui';
import { RequireStore, StoreKind, useCurrentStore } from '@features/storeconfig';
import { useCanManageStall, useStallProfile, useUpdateStallProfile } from '../hooks/useLocalMarket.js';
import { describeStallFailure, MODULE_OFF, STALL_STATUS } from '../utils/stall-copy.js';
import { diffProfile, toProfileDraft, validateProfile } from '../utils/stall-form.js';

// Input and domain failures go to the error summary; the rest are shown as an alert above the form.
const FORM_KINDS = new Set(['validation', 'unprocessable']);
const FIELDS = {
  displayName: ['stall-display-name', 'Stall name'],
  buildingBlock: ['stall-building-block', 'Building or block'],
  unitLabel: ['stall-unit-label', 'Unit'],
  fulfillment: ['stall-self-delivery', 'Fulfillment'],
  offersSelfDelivery: ['stall-self-delivery', 'Self delivery'],
  selfDeliveryFee: ['stall-self-delivery-fee', 'Self delivery fee'],
  offersPickup: ['stall-pickup', 'Pickup'],
  defaultOpening: ['stall-opening', 'Opens at'],
  defaultClosing: ['stall-closing', 'Closes at'],
};
const fieldIds = Object.fromEntries(Object.entries(FIELDS).map(([key, [id]]) => [key, id]));
const labels = Object.fromEntries(Object.entries(FIELDS).map(([key, [, label]]) => [key, label]));
const asSummary = (errors) => ({ formErrors: [], fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) });

function ProfileForm({ storeId, stall, canEdit }) {
  const [draft, setDraft] = useState(() => toProfileDraft(stall));
  const [clientErrors, setClientErrors] = useState(null);
  const update = useUpdateStallProfile(storeId);
  const { notify } = useNotify();

  const body = canEdit ? diffProfile(stall, draft) : null;
  const dirty = body !== null;
  const blocker = useUnsavedChanges(dirty && !update.isPending);
  const serverError = isApiRequestError(update.error) ? update.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: formError.fieldErrors }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key]?.[0] ?? summaryError?.fieldErrors[key]?.[0];

  const setText = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const setFlag = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.checked }));
  const discard = () => {
    setDraft(toProfileDraft(stall));
    setClientErrors(null);
    update.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!body) return;
    const errors = validateProfile(draft);
    if (Object.keys(errors).length) {
      setClientErrors(asSummary(errors));
      return;
    }
    setClientErrors(null);
    update.mutate(body, {
      onSuccess: (saved) => {
        setDraft(toProfileDraft(saved));
        notify({ tone: 'success', title: 'Stall profile saved' });
      },
    });
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Stall profile">
      {!canEdit && (
        <Alert tone="info" title="View only.">
          Changing the stall profile needs the local market manage permission in this store. Ask the stall owner.
        </Alert>
      )}
      {stall.verificationStatus === 'SUSPENDED' && (
        <Alert tone="warning" title="This stall is suspended.">
          {`Buyers cannot see it until platform staff reinstate it.${stall.reviewReason ? ` Reason: ${stall.reviewReason}` : ''}`}
        </Alert>
      )}
      {serverError && !formError && <Alert tone="danger" live="assertive">{describeStallFailure(serverError, 'profile')}</Alert>}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />

      <Card title="Verification">
        <KeyValueList
          items={[
            { term: 'Status', value: <StatusBadge status={stall.verificationStatus} map={STALL_STATUS} /> },
            { term: 'Reviewed', value: stall.reviewedAt ? <DateText value={stall.reviewedAt} /> : '—' },
            { term: 'Cluster', value: <code className="text-mono">{stall.clusterId}</code> },
            { term: 'Stock location', value: stall.stockLocationId ? <code className="text-mono">{stall.stockLocationId}</code> : '—' },
          ]}
        />
        <p className="text-small text-muted">Only platform staff change these.</p>
      </Card>

      <fieldset className="fieldset--plain stack" disabled={!canEdit || update.isPending}>
        <Card title="Shown to buyers">
          <div className="form-grid">
            <TextInput id={fieldIds.displayName} label="Stall name" required maxLength={255} value={draft.displayName} onChange={setText('displayName')} error={errorFor('displayName')} help="Does not rename the store." />
            <TextInput id={fieldIds.buildingBlock} label="Building or block" maxLength={50} value={draft.buildingBlock} onChange={setText('buildingBlock')} error={errorFor('buildingBlock')} help="Shown publicly, so buyers can collect. Leave empty to remove." />
            <TextInput id={fieldIds.unitLabel} label="Unit" maxLength={50} value={draft.unitLabel} onChange={setText('unitLabel')} error={errorFor('unitLabel')} help="Shown publicly. Leave empty to remove." />
          </div>
        </Card>
        <Card title="Fulfillment and hours">
          <div className="stack">
            <Checkbox id={fieldIds.offersSelfDelivery} label="Self delivery" checked={draft.offersSelfDelivery} onChange={setFlag('offersSelfDelivery')} error={errorFor('fulfillment') ?? errorFor('offersSelfDelivery')} />
            {draft.offersSelfDelivery && (
              <TextInput
                id={fieldIds.selfDeliveryFee}
                label="Self delivery fee (VND)"
                inputMode="numeric"
                autoComplete="off"
                maxLength={7}
                value={draft.selfDeliveryFee}
                onChange={setText('selfDeliveryFee')}
                error={errorFor('selfDeliveryFee')}
                help="A flat fee per order, whole VND up to 1,000,000. 0 means free delivery. Pickup is always free."
              />
            )}
            <Checkbox id={fieldIds.offersPickup} label="Pickup at the stall" checked={draft.offersPickup} onChange={setFlag('offersPickup')} error={errorFor('offersPickup')} />
            <div className="form-grid">
              <TextInput id={fieldIds.defaultOpening} type="time" label="Opens at" required value={draft.defaultOpening} onChange={setText('defaultOpening')} error={errorFor('defaultOpening')} />
              <TextInput id={fieldIds.defaultClosing} type="time" label="Closes at" required value={draft.defaultClosing} onChange={setText('defaultClosing')} error={errorFor('defaultClosing')} help="Default hours on every day, in the cluster's local time." />
            </div>
          </div>
        </Card>
      </fieldset>

      {canEdit && (
        <FormActions>
          <Button type="submit" variant="primary" icon="content-save-outline" disabled={!dirty} pending={update.isPending} pendingLabel="Saving…">
            Save changes
          </Button>
          <Button disabled={!dirty || update.isPending} onClick={discard}>Discard changes</Button>
        </FormActions>
      )}
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}

const NOT_A_STALL = 'Stall profiles exist only for stores created by approving a stall application.';

/**
 * The store's kind (TASK-026, backend E03-T15) says whether it is a stall, so an ordinary store sends no request.
 * In a stall, a 404 means local market is switched off. Without a kind (the store summary failed), a 404 means
 * either, as before.
 */
function StallProfile({ storeId }) {
  const { kind, kindPending, permissions } = useCurrentStore();
  const standard = kind === StoreKind.STANDARD;
  const profile = useStallProfile(storeId, { enabled: !kindPending && !standard });
  const canEdit = useCanManageStall();
  if (kindPending) return <LoadingState label="Loading the stall profile…" />;
  if (standard) {
    return (
      <EmptyState title="This store is not a market stall">
        <p className="text-muted">{NOT_A_STALL}</p>
      </EmptyState>
    );
  }
  if (profile.isPending) return <LoadingState label="Loading the stall profile…" />;
  if (profile.error?.kind === 'not-found') {
    return kind === StoreKind.MARKET_STALL ? (
      <EmptyState title="The stall profile is not available">
        <p className="text-muted">This store is a market stall, but the backend did not find its profile. {MODULE_OFF}</p>
      </EmptyState>
    ) : (
      <EmptyState title="This store is not a market stall">
        <p className="text-muted">{NOT_A_STALL} {MODULE_OFF}</p>
      </EmptyState>
    );
  }
  if (profile.error) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  return (
    <div className="stack">
      <PageActions>
        <LinkButton to="/settings/stall/calendar" icon="calendar-month-outline">Operating calendar</LinkButton>
        <LinkButton to="/settings/stall/fees" icon="receipt-text-outline">Fee balance</LinkButton>
        <LinkButton to="/settings/stall/photos" icon="file-upload-outline">Photos</LinkButton>
        {permissions.includes('payment.manage') && <LinkButton to="/settings/stall/payee" icon="credit-card-outline">Payee account</LinkButton>}
      </PageActions>
      <ProfileForm storeId={storeId} stall={profile.data} canEdit={canEdit} />
    </div>
  );
}

/** /settings/stall: the current store's market stall profile (TASK-022, backend E19-T03). */
export function StallProfilePage() {
  return <RequireStore>{(storeId) => <StallProfile key={storeId} storeId={storeId} />}</RequireStore>;
}

export default StallProfilePage;
