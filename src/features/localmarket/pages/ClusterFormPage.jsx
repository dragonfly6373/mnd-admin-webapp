import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import {
  Alert, Button, Card, EmptyState, ErrorState, FormActions, FormErrorSummary, KeyValueList, LinkButton, LoadingState, StatusBadge, TextInput, UnsavedChangesPrompt, useNotify, useUnsavedChanges,
} from '@common/components/ui';
import { useCluster, useCreateCluster, useUpdateCluster } from '../hooks/useLocalMarket.js';
import { CLUSTER_STATUS, EMPTY_CLUSTER, diffCluster, toClusterDraft, toCreateBody, validateCluster } from '../utils/cluster-form.js';
import { ClusterFeeCard } from '../components/ClusterFeeCard.jsx';
import { describeClusterFailure, isUnknownOutcome } from '../utils/stall-copy.js';

const FIELDS = {
  code: ['cluster-code', 'Code'], name: ['cluster-name', 'Name'], province: ['cluster-province', 'Province'], district: ['cluster-district', 'District'],
  ward: ['cluster-ward', 'Ward'], addressLine: ['cluster-address', 'Address'], latitude: ['cluster-latitude', 'Latitude'], longitude: ['cluster-longitude', 'Longitude'],
  coverageRadiusM: ['cluster-radius', 'Coverage radius'], residentialUnits: ['cluster-units', 'Homes'], salesChannelId: ['cluster-channel', 'Sales channel ID'], regionId: ['cluster-region', 'Region ID'],
};
const fieldIds = Object.fromEntries(Object.entries(FIELDS).map(([k, [id]]) => [k, id]));
const labels = Object.fromEntries(Object.entries(FIELDS).map(([k, [, l]]) => [k, l]));
const asSummary = (errors) => ({ formErrors: [], fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) });
const FORM_KINDS = new Set(['validation', 'unprocessable']);

function ClusterForm({ cluster }) {
  const editing = Boolean(cluster);
  const navigate = useNavigate();
  const { notify } = useNotify();
  const create = useCreateCluster();
  const update = useUpdateCluster(cluster?.id);
  const save = editing ? update : create;
  const [draft, setDraft] = useState(() => (editing ? toClusterDraft(cluster) : EMPTY_CLUSTER));
  const [clientErrors, setClientErrors] = useState(null);
  const body = editing ? diffCluster(cluster, draft) : toCreateBody(draft);
  const dirty = editing ? body !== null : Object.values(draft).some((v) => v !== '');
  const blocker = useUnsavedChanges(dirty && !save.isPending && !save.isSuccess);
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: formError.fieldErrors }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key]?.[0] ?? summaryError?.fieldErrors[key]?.[0];
  const unknown = isUnknownOutcome(save.error);
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const errors = validateCluster(draft, { saved: cluster });
    if (Object.keys(errors).length) { setClientErrors(asSummary(errors)); return; }
    setClientErrors(null);
    if (editing && !body) return;
    save.mutate(editing ? body : toCreateBody(draft), {
      onSuccess: (saved) => {
        notify({ tone: 'success', title: editing ? 'Cluster saved' : 'Cluster created' });
        if (editing) setDraft(toClusterDraft(saved));
        else navigate(`/system/local-market/clusters/${encodeURIComponent(saved.id)}`, { replace: true });
      },
    });
  };
  const changeStatus = (status) => update.mutate({ status }, {
    onSuccess: () => notify({ tone: 'success', title: status === 'SUSPENDED' ? 'Cluster suspended' : 'Cluster reactivated' }),
  });
  const text = (key, props = {}) => <TextInput id={fieldIds[key]} label={labels[key]} value={draft[key]} onChange={set(key)} error={errorFor(key)} {...props} />;

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label={editing ? 'Cluster' : 'New cluster'}>
      {serverError && !formError && <Alert tone="danger" live="assertive">{describeClusterFailure(serverError)}</Alert>}
      {unknown && !editing && <Alert tone="warning" live="assertive" title="No answer from the server.">The cluster may have been created. Check the cluster list before saving again: a second save with the same code is refused.</Alert>}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />
      {editing && (
        <Card title="Status">
          <div className="stack">
            <p><StatusBadge status={cluster.status} map={CLUSTER_STATUS} /></p>
            <p className="text-muted text-small">{cluster.status === 'ACTIVE' ? 'Suspending a cluster stops its stalls from operating until it is reactivated.' : 'The stalls of a suspended cluster do not operate.'}</p>
            <div className="form-actions">
              {cluster.status === 'ACTIVE'
                ? <Button variant="danger" disabled={update.isPending || dirty} onClick={() => changeStatus('SUSPENDED')}>Suspend cluster</Button>
                : <Button disabled={update.isPending || dirty} onClick={() => changeStatus('ACTIVE')}>Reactivate cluster</Button>}
              {dirty && <span className="text-small text-muted">Save or discard your edits first.</span>}
            </div>
          </div>
        </Card>
      )}
      <fieldset className="fieldset--plain stack" disabled={save.isPending}>
        <Card title="Cluster">
          <div className="form-grid">
            {text('code', { required: true, maxLength: 50, help: 'Letters, digits, "_" and "-". Stored in upper case; unique among live clusters.' })}
            {text('name', { required: true, maxLength: 255 })}
          </div>
        </Card>
        <Card title="Place">
          <div className="form-grid">
            {text('province', { required: true, maxLength: 100 })}
            {text('district', { required: true, maxLength: 100 })}
            {text('ward', { required: true, maxLength: 100 })}
            {text('addressLine', { required: true, maxLength: 255 })}
            {text('latitude', { required: true, inputMode: 'decimal', help: '-90 to 90, up to 7 decimals.' })}
            {text('longitude', { required: true, inputMode: 'decimal', help: '-180 to 180, up to 7 decimals.' })}
            {text('coverageRadiusM', { inputMode: 'numeric', help: editing ? 'Metres.' : 'Metres. Empty means 2000.' })}
            {text('residentialUnits', { inputMode: 'numeric', help: 'Homes in the cluster. Once set it cannot be cleared.' })}
          </div>
        </Card>
        <Card title="Sales channel and region">
          <div className="form-grid">
            {text('salesChannelId', { required: true, maxLength: 255, help: 'The ID of the cluster’s sales channel. The backend checks it exists.' })}
            {text('regionId', { required: true, maxLength: 255, help: 'The ID of the cluster’s region. The backend checks it exists.' })}
          </div>
        </Card>
      </fieldset>
      <FormActions>
        <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…" disabled={editing && !dirty}>{editing ? 'Save changes' : 'Create cluster'}</Button>
        {editing && dirty && <Button onClick={() => { setDraft(toClusterDraft(cluster)); setClientErrors(null); save.reset(); }}>Discard changes</Button>}
      </FormActions>
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}

function EditCluster({ id }) {
  const cluster = useCluster(id);
  usePageTitle(cluster.data ? `Cluster ${cluster.data.code}` : 'Cluster');
  if (cluster.isPending) return <LoadingState label="Loading the cluster…" />;
  if (cluster.error?.kind === 'not-found') return <EmptyState title="Cluster not found" actions={<LinkButton to="/system/local-market/clusters">Back to clusters</LinkButton>}><p className="text-muted">It was removed, or local market was switched off.</p></EmptyState>;
  if (cluster.error) return <ErrorState error={cluster.error} onRetry={() => cluster.refetch()} />;
  const c = cluster.data;
  return (
    <div className="stack">
      <PageActions><LinkButton to="/system/local-market/clusters" icon="arrow-left">All clusters</LinkButton></PageActions>
      <KeyValueList items={[{ term: 'Version', value: String(c.version) }, { term: 'ID', value: <code className="text-mono">{c.id}</code> }]} />
      <ClusterForm key={`${c.id}:${c.version}`} cluster={c} />
      <ClusterFeeCard key={`${c.id}:${c.defaultDailyFee}`} cluster={c} />
    </div>
  );
}

/** /system/local-market/clusters/new and /:id: create or edit one cluster (TASK-031, backend E19-T02). */
export function ClusterFormPage() {
  const { id } = useParams();
  usePageTitle(id ? 'Cluster' : 'New cluster');
  if (id) return <EditCluster id={id} />;
  return (
    <div className="stack">
      <PageActions><LinkButton to="/system/local-market/clusters" icon="arrow-left">All clusters</LinkButton></PageActions>
      <ClusterForm cluster={null} />
    </div>
  );
}
