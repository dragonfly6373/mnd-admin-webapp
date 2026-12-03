import { useState } from 'react';
import { Alert, Button, Dialog, TextInput, useNotify } from '@common/components/ui';
import { useAdjustStallFee, useSetStallDailyFee, useTopUpStallFee } from '../hooks/useLocalMarket.js';
import { checkAdjustment, checkDailyFee, checkTopUp } from '../utils/operating-day.js';
import { describeStallFailure, isUnknownOutcome } from '../utils/stall-copy.js';

const COPY = {
  topup: { title: 'Record a fee top-up', description: 'A bank transfer the stall made to the platform. The same bank reference credits only once.', submit: 'Record top-up', pending: 'Recording…', done: 'Top-up recorded' },
  adjust: { title: 'Adjust the fee balance', description: 'A manual correction with a reason. A negative amount takes money off; the balance cannot go below zero.', submit: 'Adjust balance', pending: 'Adjusting…', done: 'Balance adjusted' },
  setting: { title: 'Set the daily fee', description: "The stall's own daily fee in whole VND. Leave it empty to use the cluster's default again.", submit: 'Save daily fee', pending: 'Saving…', done: 'Daily fee saved' },
};

/** The error text of a failed write; an adjustment is not replay-safe, so an unknown outcome says to check the ledger first. */
function Failure({ error, replaySafe }) {
  if (!error) return null;
  if (isUnknownOutcome(error)) {
    return (
      <Alert tone="warning" live="assertive" title="No answer from the server.">
        {replaySafe ? 'The change may or may not have been made. Send it again: the server applies it only once.' : "The adjustment may have been made. Check the stall's fee ledger in its store before adjusting again."}
      </Alert>
    );
  }
  return <Alert tone="danger" live="assertive">{error.kind === 'conflict' ? (error.formErrors?.[0] ?? 'This conflicts with the stall\'s fee account (a repeated bank reference, or a balance that would go below zero).') : describeStallFailure(error, 'profile')}</Alert>;
}

/** Platform fee actions on one stall: `mode` is `topup`, `adjust` or `setting` (TASK-031 slice 4, backend E19-T07). */
export function StallFeeDialog({ stall, mode, onClose }) {
  const [values, setValues] = useState({ amount: '', bankReference: '', transferredOn: '', reason: '', dailyFee: stall.dailyFeeOverride === null || stall.dailyFeeOverride === undefined ? '' : String(stall.dailyFeeOverride) });
  const [errors, setErrors] = useState({});
  const topUp = useTopUpStallFee();
  const adjust = useAdjustStallFee();
  const setting = useSetStallDailyFee();
  const write = { topup: topUp, adjust, setting }[mode];
  const { notify } = useNotify();
  const copy = COPY[mode];
  const locked = write.isPending || isUnknownOutcome(write.error);
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));
  const fieldError = (key) => errors[key] ?? write.error?.fieldErrors?.[key]?.[0];

  const submit = (event) => {
    event.preventDefault();
    let call;
    if (mode === 'topup') call = checkTopUp(values);
    else if (mode === 'adjust') call = checkAdjustment(values);
    else call = checkDailyFee(values.dailyFee);
    setErrors(call.errors ?? {});
    if (call.errors) return;
    const done = () => { notify({ tone: 'success', title: copy.done, body: stall.displayName }); onClose(); };
    if (mode === 'setting') write.mutate({ stallId: stall.id, dailyFeeOverride: call.dailyFeeOverride }, { onSuccess: done });
    else write.mutate({ stallId: stall.id, ...call.body }, { onSuccess: done });
  };

  return (
    <Dialog open title={copy.title} description={copy.description} onClose={() => !write.isPending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate>
        <p><strong>{stall.displayName}</strong></p>
        <Failure error={write.error} replaySafe={mode !== 'adjust'} />
        {mode === 'topup' && (
          <>
            <TextInput label="Amount (VND)" required inputMode="numeric" autoComplete="off" value={values.amount} onChange={set('amount')} error={fieldError('amount')} readOnly={locked} data-autofocus />
            <TextInput label="Bank reference" required maxLength={100} autoComplete="off" value={values.bankReference} onChange={set('bankReference')} error={fieldError('bankReference')} readOnly={locked} />
            <TextInput label="Transferred on" type="date" required value={values.transferredOn} onChange={set('transferredOn')} error={fieldError('transferredOn')} readOnly={locked} />
          </>
        )}
        {mode === 'adjust' && (
          <>
            <TextInput label="Amount (VND)" required inputMode="numeric" autoComplete="off" value={values.amount} onChange={set('amount')} error={fieldError('amount')} readOnly={locked} help="Whole VND, not 0. Negative takes money off." data-autofocus />
            <TextInput label="Reason" required maxLength={500} autoComplete="off" value={values.reason} onChange={set('reason')} error={fieldError('reason')} readOnly={locked} />
          </>
        )}
        {mode === 'setting' && (
          <TextInput label="Daily fee (VND)" inputMode="numeric" autoComplete="off" value={values.dailyFee} onChange={set('dailyFee')} error={fieldError('dailyFeeOverride')} readOnly={locked} help={stall.dailyFeeOverride === null ? "This stall uses its cluster's default now. 0 waives the fee." : '0 waives the fee. Leave empty to use the cluster default again.'} data-autofocus />
        )}
        <div className="inline">
          <Button type="submit" variant="primary" pending={write.isPending} pendingLabel={copy.pending}>{isUnknownOutcome(write.error) && mode !== 'adjust' ? 'Send again' : copy.submit}</Button>
          <Button disabled={write.isPending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
