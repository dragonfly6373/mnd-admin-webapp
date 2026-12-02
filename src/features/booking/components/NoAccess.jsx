import { Alert } from '@common/components/ui';

/** Shown instead of a booking screen when the store grants no `booking.read`; no request is sent (RULES §8). */
export function NoAccess({ what }) {
  return (
    <Alert tone="info" title={`${what} are not shown to you.`}>
      Viewing {what.toLowerCase()} needs the booking.read permission in this store. Ask a store owner if you need it.
    </Alert>
  );
}
