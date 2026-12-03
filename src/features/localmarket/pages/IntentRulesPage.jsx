import { useState } from 'react';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Alert, Button, ConfirmDialog, DataTable, EmptyState, Pagination, useNotify, useUrlFilters } from '@common/components/ui';
import { IntentRuleDrawer } from '../components/IntentRuleDrawer.jsx';
import { useDeleteIntentRule, useIntentRules } from '../hooks/useLocalMarket.js';
import { windowLabel } from '../utils/intent-rule-form.js';
import { describeIntentFailure, isUnknownOutcome, MODULE_OFF } from '../utils/stall-copy.js';

const LIMIT = 20;

/** /system/local-market/intent-rules: the intent dictionary behind buyers' stall search (TASK-031 slice 4, backend E19-T09). */
export function IntentRulesPage() {
  const { filters, setFilters } = useUrlFilters({ page: '0' });
  const page = Number(filters.page) || 0;
  const rules = useIntentRules({ page, limit: LIMIT });
  const remove = useDeleteIntentRule();
  const { notify } = useNotify();
  const [editing, setEditing] = useState(null); // { rule } | { rule: null } for a new one
  const [removing, setRemoving] = useState(null);
  if (rules.error?.kind === 'not-found') {
    return <EmptyState title="Local market is not available"><p className="text-muted">{MODULE_OFF}</p></EmptyState>;
  }
  const confirm = () =>
    remove.mutate(removing.id, {
      onSuccess: () => {
        notify({ tone: 'success', title: 'Intent rule deleted' });
        setRemoving(null);
      },
      onError: (error) => {
        if (!isUnknownOutcome(error)) {
          notify({ tone: 'warning', title: 'Intent rule not deleted', body: describeIntentFailure(error) });
          setRemoving(null);
        }
      },
    });
  return (
    <div className="stack">
      <PageActions><Button variant="primary" icon="plus" onClick={() => setEditing({ rule: null })}>New rule</Button></PageActions>
      <p className="text-muted">When a buyer's search matches one of a rule's phrases, stalls selling in the rule's categories rank higher, inside its time window. The highest priority is listed first.</p>
      <DataTable
        caption="Intent rules"
        columns={[
          { id: 'code', header: 'Intent', rowHeader: true, cell: (r) => <code className="text-mono">{r.intentCode}</code> },
          { id: 'phrases', header: 'Phrases', cell: (r) => r.phrases.join(', ') },
          { id: 'categories', header: 'Categories', align: 'end', cell: (r) => r.categoryIds.length },
          { id: 'window', header: 'Window', cell: (r) => windowLabel(r) },
          { id: 'priority', header: 'Priority', align: 'end', cell: (r) => r.priority },
        ]}
        rows={rules.data?.rows ?? []}
        getRowLabel={(r) => `rule ${r.intentCode}`}
        loading={rules.isFetching}
        error={rules.error}
        onRetry={() => rules.refetch()}
        rowActions={(r) => [
          { id: 'edit', label: 'Edit rule', icon: 'pencil-outline', onSelect: () => setEditing({ rule: r }) },
          { id: 'delete', label: 'Delete rule', icon: 'delete-outline', tone: 'danger', onSelect: () => setRemoving(r) },
        ]}
        empty={<EmptyState title="No intent rules"><p className="text-muted">Add a rule to teach the search what a phrase means.</p></EmptyState>}
      />
      {rules.data && rules.data.total > 0 && <Pagination label="Rule pages" page={page} limit={LIMIT} total={rules.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />}
      {editing && <IntentRuleDrawer key={editing.rule?.id ?? 'new'} rule={editing.rule} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog open title={`Delete rule ${removing.intentCode}?`} tone="danger" confirmLabel="Delete" pendingLabel="Deleting…" pending={remove.isPending} onConfirm={confirm} onCancel={() => setRemoving(null)}>
          <div className="stack">
            <p>Searches stop using this rule at once. You can add it again as a new rule.</p>
            {isUnknownOutcome(remove.error) && <Alert tone="warning" live="assertive" title="No answer from the server.">The rule may already be deleted. Close this and check the list.</Alert>}
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
