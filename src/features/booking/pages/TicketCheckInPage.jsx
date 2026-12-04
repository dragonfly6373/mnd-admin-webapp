import { useState } from 'react';
import { Alert, Button, Card, KeyValueList, StatusBadge, TextInput, useNotify } from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { NoAccess } from '../components/NoAccess.jsx';
import { TicketScanner } from '../components/TicketScanner.jsx';
import { useBookingAccess, useBookingTransition, useResolveTicket, useResources } from '../hooks/useBooking.js';
import { BOOKING_STATUS } from '../utils/booking-copy.js';
import { formatInZone } from '../utils/time-zone.js';
import { newIdempotencyKey } from '../utils/transition.js';
import { canScanWithCamera, cleanToken, describeCheckInFailure, describeTicketFailure, NOT_CHECKABLE, TOKEN_MAX } from '../utils/ticket.js';
import { isUnknownOutcome } from '../utils/booking-copy.js';

function CheckIn({ storeId, canManage }) {
  // The token lives in this component's state only: never in the URL, storage, a query key or a log.
  const [token, setToken] = useState('');
  const [scanning, setScanning] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);
  const resolve = useResolveTicket(storeId);
  const checkIn = useBookingTransition(storeId);
  const resources = useResources(storeId);
  const { notify } = useNotify();
  const ticket = resolve.data;
  const resource = (resources.data ?? []).find((r) => r.id === ticket?.resourceId);
  const unknown = isUnknownOutcome(checkIn.error);

  const clear = () => {
    setToken('');
    setScanning(false);
    setKey(newIdempotencyKey());
    resolve.reset();
    checkIn.reset();
  };

  const lookUp = (text) => {
    const value = cleanToken(text);
    if (!value) return;
    checkIn.reset();
    setKey(newIdempotencyKey());
    resolve.mutate(value);
  };

  const submit = (event) => {
    event.preventDefault();
    lookUp(token);
  };

  const confirm = () =>
    checkIn.mutate(
      { instanceId: ticket.instanceId, action: 'check-in', idempotencyKey: key },
      {
        onSuccess: () => {
          notify({ tone: 'success', title: 'Guest checked in' });
          clear();
        },
      },
    );

  const status = ticket ? BOOKING_STATUS[ticket.status] : null;
  const blocked = ticket ? NOT_CHECKABLE[ticket.status] : null;

  return (
    <div className="stack">
      <p className="text-muted">Type or paste the guest's ticket code{canScanWithCamera() ? ', or scan its QR code with the camera' : ''}. The ticket shows the slot, resource and places only, never a name.</p>
      <form className="stack" onSubmit={submit} noValidate>
        <TextInput
          label="Ticket code"
          value={token}
          maxLength={TOKEN_MAX}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            setToken(e.target.value);
            if (resolve.data || resolve.error) {
              resolve.reset();
              checkIn.reset();
            }
          }}
        />
        <div className="page-actions">
          <Button type="submit" variant="primary" pending={resolve.isPending} pendingLabel="Looking up…" disabled={!cleanToken(token)}>Look up ticket</Button>
          {canScanWithCamera() && !scanning && <Button onClick={() => setScanning(true)}>Scan with camera</Button>}
          {(token || ticket) && <Button onClick={clear}>Clear</Button>}
        </div>
      </form>
      {scanning && (
        <TicketScanner
          onScan={(value) => {
            setScanning(false);
            setToken(value);
            lookUp(value);
          }}
          onClose={() => setScanning(false)}
        />
      )}
      {resolve.error && <Alert tone="danger" live="assertive" title="Ticket not accepted">{describeTicketFailure(resolve.error)}</Alert>}
      {ticket && (
        <Card title="Booking">
          <div className="stack">
            <KeyValueList
              items={[
                { term: 'Slot', value: formatInZone(ticket.startsAt, resource?.timeZone) },
                { term: 'Resource', value: resource?.name ?? <code className="text-mono">{ticket.resourceId}</code> },
                { term: 'Places', value: ticket.quantity },
                { term: 'Status', value: <StatusBadge status={ticket.status} map={BOOKING_STATUS} /> },
              ]}
            />
            {blocked && <Alert tone="warning" title={status?.label ?? ticket.status}>{blocked}</Alert>}
            {!blocked && !canManage && <Alert tone="info">Checking in needs the booking manage permission in this store.</Alert>}
            {checkIn.error && (
              <Alert tone={unknown ? 'warning' : 'danger'} live="assertive" title={unknown ? 'No answer from the server.' : 'Check-in refused'}>
                {unknown ? 'The check-in may or may not have been made. Send it again: the server applies it only once.' : describeCheckInFailure(checkIn.error)}
              </Alert>
            )}
            {!blocked && canManage && (
              <div className="page-actions">
                <Button variant="primary" icon="login" pending={checkIn.isPending} pendingLabel="Sending…" onClick={confirm}>{unknown ? 'Send again' : 'Check in'}</Button>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function Gate({ storeId }) {
  const { canRead, canManage } = useBookingAccess();
  return canRead ? <CheckIn storeId={storeId} canManage={canManage} /> : <NoAccess what="Ticket check-in" />;
}

/** /booking/check-in: staff resolve a guest's ticket token and check the booking in (TASK-055, store ADR-100). */
export function TicketCheckInPage() {
  return <RequireStore>{(storeId) => <Gate key={storeId} storeId={storeId} />}</RequireStore>;
}

export default TicketCheckInPage;
