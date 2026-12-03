import { useState } from 'react';
import { Alert, Button, Card, MoneyText, TextInput, useNotify } from '@common/components/ui';
import { useSetClusterDefaultFee } from '../hooks/useLocalMarket.js';
import { checkClusterFee } from '../utils/operating-day.js';
import { describeClusterFailure, isUnknownOutcome } from '../utils/stall-copy.js';

const asText = (fee) => (fee === null || fee === undefined ? '' : String(fee));

/**
 * The cluster's default daily fee (TASK-031, backend E19-T07 write, E19-T17 read): the fee of every stall of the cluster
 * that has no override of its own. Whole VND; 0 waives it. The save has no version and is replay-safe, so an unknown
 * outcome offers "Send again" with the same value.
 */
export function ClusterFeeCard({ cluster }) {
  const [text, setText] = useState(() => asText(cluster.defaultDailyFee));
  const [error, setError] = useState(null);
  const save = useSetClusterDefaultFee(cluster.id);
  const { notify } = useNotify();
  const unknown = isUnknownOutcome(save.error);
  const known = cluster.defaultDailyFee !== null && cluster.defaultDailyFee !== undefined;
  const dirty = text.trim() !== asText(cluster.defaultDailyFee);
  const submit = (event) => {
    event.preventDefault();
    const checked = checkClusterFee(text);
    setError(checked.errors?.defaultDailyFee ?? null);
    if (checked.errors) return;
    save.mutate(checked.defaultDailyFee, {
      onSuccess: () => notify({ tone: 'success', title: 'Default daily fee saved', body: 'It applies to every stall of this cluster that has no fee of its own.' }),
    });
  };
  return (
    <Card title="Daily fee">
      <form className="stack" onSubmit={submit} noValidate>
        <p className="text-muted">
          {known ? <>Stalls of this cluster without a fee of their own pay <strong><MoneyText amount={cluster.defaultDailyFee} currency="VND" /></strong> for each operating day.</> : 'The default daily fee could not be read.'}
          {' '}A stall can have its own fee, set from the stall review queue.
        </p>
        <TextInput label="Default daily fee (VND)" inputMode="numeric" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} error={error ?? save.error?.fieldErrors?.defaultDailyFee?.[0]} readOnly={save.isPending || unknown} help="Whole VND. 0 waives the fee for every stall without a fee of its own." />
        {save.error && !unknown && <Alert tone="danger" live="assertive">{describeClusterFailure(save.error)}</Alert>}
        {unknown && <Alert tone="warning" live="assertive" title="No answer from the server.">The fee may or may not have been saved. Send it again: it sets the same value, so sending it twice is harmless.</Alert>}
        <div className="inline">
          <Button type="submit" variant="primary" pending={save.isPending} pendingLabel="Saving…" disabled={!dirty && !unknown}>{unknown ? 'Send again' : 'Save default fee'}</Button>
        </div>
      </form>
    </Card>
  );
}
