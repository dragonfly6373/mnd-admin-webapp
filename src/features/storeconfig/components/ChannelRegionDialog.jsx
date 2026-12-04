import { useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { Alert, Button, Dialog, ErrorState, Select, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useSetChannelRegion } from '../hooks/useStoreSettings.js';

/** What the region link does for search; shown on the page and in the dialog (store ADR-095, E15-T10). */
export const REGION_LINK_EXPLAINED =
  'A channel\'s region sets the currency and prices search shows. Until a channel is linked to a region, search shows no prices for it, and price and region filters match nothing.';

/** Set or clear the region of one sales channel (TASK-052). One save is one request with one step-up proof. */
export function ChannelRegionDialog({ storeId, channel, regions, onClose }) {
  const [regionId, setRegionId] = useState(channel.regionId ?? '');
  const mutation = useSetChannelRegion(storeId);
  const { notify } = useNotify();
  const unchanged = regionId === (channel.regionId ?? '');
  const known = regions.some((r) => r.regionId === channel.regionId);
  const options = [
    { value: '', label: 'No region' },
    ...(channel.regionId && !known ? [{ value: channel.regionId, label: `${channel.regionId} (unknown region)` }] : []),
    ...regions.map((r) => ({ value: r.regionId, label: `${r.name} (${r.currencyCode})` })),
  ];
  const serverError = isApiRequestError(mutation.error) ? mutation.error : null;
  const save = () => {
    if (unchanged) return;
    mutation.mutate({ channelId: channel.id, regionId }, {
      onSuccess: () => {
        notify({ tone: 'success', title: regionId ? 'Region linked' : 'Region cleared', body: channel.name });
        onClose();
      },
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your change is still here.' });
      },
    });
  };
  const pending = mutation.isPending;
  return (
    <Dialog
      open
      title={`Region of ${channel.name}`}
      onClose={() => !pending && onClose()}
      actions={<><Button disabled={pending} onClick={onClose}>Cancel</Button><Button variant="primary" pending={pending} pendingLabel="Saving…" disabled={unchanged} onClick={save}>Save region</Button></>}
    >
      <div className="stack">
        <Alert tone="info">{REGION_LINK_EXPLAINED} Sales channels are shared by every store, so a change here applies everywhere.</Alert>
        {serverError && <ErrorState error={serverError} />}
        <Select label="Region" options={options} value={regionId} onChange={(e) => setRegionId(e.target.value)} disabled={pending} />
      </div>
    </Dialog>
  );
}
