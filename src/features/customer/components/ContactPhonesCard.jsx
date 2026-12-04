import { Badge, Card, ErrorState, LoadingState } from '@common/components/ui';
import { useContactPhones } from '../hooks/useCustomers.js';
import { groupContactPhones } from '../utils/customer-copy.js';

/**
 * The customer's emergency and notification phones, read only (TASK-042, backend E06-T09). The backend always masks
 * them for staff, so they are shown exactly as received: this card never unmasks, never copies, never caches them
 * beyond the query. Staff cannot edit them (the owner routes are buyer only).
 */
export function ContactPhonesCard({ storeId, customerId }) {
  const query = useContactPhones(storeId, customerId);
  const groups = groupContactPhones(query.data);
  const unavailable = query.error?.kind === 'forbidden' || query.error?.kind === 'not-found';
  return (
    <Card title="Contact phones">
      {query.isPending && <LoadingState label="Loading the contact phones…" />}
      {unavailable && <p className="text-muted">Contact phones are not available for this customer in this store.</p>}
      {query.error && !unavailable && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {query.data && (
        <div className="stack">
          <p className="field-help">Numbers are always masked for staff. Only the customer can change them.</p>
          {groups.length === 0 && <p className="text-muted">The customer has saved no emergency or notification phone.</p>}
          {groups.map((group) => (
            <div key={group.type} className="stack stack--tight">
              <h3>{group.label}</h3>
              <ul className="stack stack--tight list-reset">
                {group.phones.map((p) => (
                  <li key={p.id} className="stack stack--tight">
                    <p>
                      <strong>{p.name || 'Unnamed contact'}</strong>
                      {p.relationship && <span className="text-muted"> · {p.relationship}</span>}{' '}
                      {p.primary && <Badge tone="info">Primary</Badge>}{' '}
                      {p.unverified && <Badge tone="warning">Unverified</Badge>}
                    </p>
                    <p className="text-mono">{p.phone}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
