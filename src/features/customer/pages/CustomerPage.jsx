import { Link, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Alert, Badge, Card, DateText, EmptyState, ErrorState, KeyValueList, LinkButton, LoadingState } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { useCustomer, useCustomerAccess } from '../hooks/useCustomers.js';
import { ContactPhonesCard } from '../components/ContactPhonesCard.jsx';
import { ACCOUNT_LABEL, customerName, policyFields, showsContact } from '../utils/customer-copy.js';

const none = <span className="text-muted">None</span>;
const code = (value) => (value ? <code className="text-mono">{value}</code> : none);
const date = (value) => (value ? <DateText value={value} dateStyle="medium" timeStyle="short" /> : none);
const text = (value) => value || none;

/** One saved address; masked values are shown exactly as the backend sends them. */
function Address({ address, showPhone }) {
  const name = [address.firstName, address.lastName].filter(Boolean).join(' ');
  const area = [address.city, address.province, address.postalCode].filter(Boolean).join(', ');
  const lines = [name, address.company, address.address1, address.address2, area, address.countryCode?.toUpperCase()].filter(Boolean);
  const defaults = [address.defaultShipping && 'Default shipping', address.defaultBilling && 'Default billing'].filter(Boolean);
  return (
    <li className="stack stack--tight">
      <p>
        <strong>{address.addressName || 'Address'}</strong> {defaults.map((d) => <Badge key={d} tone="info">{d}</Badge>)}
      </p>
      <address className="stack stack--tight">
        {lines.length ? lines.map((line, i) => <p key={i}>{line}</p>) : <p className="text-muted">No address lines.</p>}
      </address>
      {showPhone && (
        <p className="text-small">
          Phone: {address.phone || <span className="text-muted">None</span>}
          {address.phone && (address.phoneVerifiedAt ? <> · verified <DateText value={address.phoneVerifiedAt} dateStyle="medium" /></> : ' · not verified')}
        </p>
      )}
    </li>
  );
}

function ContactCard({ customer }) {
  const { policy } = customer;
  if (!showsContact(policy)) {
    return (
      <Card title="Contact">
        <p className="text-muted">This store's customer field policy shows no contact details. A platform administrator sets the policy.</p>
      </Card>
    );
  }
  return (
    <Card title="Contact">
      {customer.contactMasked ? (
        <Alert tone="info" title="Contact details are masked.">Seeing them in full needs the customer contact permission in this store.</Alert>
      ) : (
        <Alert tone="info" title="Full contact details.">Each view of them is recorded in the audit log.</Alert>
      )}
      <KeyValueList
        items={[
          ...(policy.email ? [{ term: 'Email', value: text(customer.email) }] : []),
          ...(policy.phone ? [{ term: 'Phone', value: text(customer.phone) }] : []),
        ]}
      />
      {policy.addresses && (
        <div className="stack stack--tight">
          <h3>Addresses</h3>
          {customer.addresses?.length ? (
            <ul className="stack list-reset">
              {customer.addresses.map((a) => <Address key={a.id} address={a} showPhone={policy.addressPhone} />)}
            </ul>
          ) : (
            <p className="text-muted">No saved addresses.</p>
          )}
        </div>
      )}
    </Card>
  );
}

function CustomerQueryState({ query }) {
  if (query.isPending) return <LoadingState label="Loading the customer…" />;
  if (query.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (query.error?.kind === 'not-found') {
    return (
      <EmptyState title="Customer not found" actions={<LinkButton to="/customers">Back to customers</LinkButton>}>
        <p className="text-muted">The customer may have no orders or groups in this store, may have been deleted, or the link may be wrong.</p>
      </EmptyState>
    );
  }
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  return null;
}

function CustomerDetail({ storeId, customerId }) {
  const customer = useCustomer(storeId, customerId);
  const { canReadOrders } = useCustomerAccess();
  usePageTitle(customer.data ? customerName(customer.data) : null);
  if (!customer.data) return <CustomerQueryState query={customer} />;
  const data = customer.data;
  const hidden = policyFields(data.policy, false);
  const ordersLink = `/orders?customerId=${encodeURIComponent(data.id)}`;

  return (
    <>
      {canReadOrders && data.firstOrderAt && (
        <PageActions>
          <LinkButton to={ordersLink}>View orders</LinkButton>
        </PageActions>
      )}
      <div className="content-grid">
        <Card title="Customer">
          <KeyValueList
            items={[
              { term: 'First name', value: text(data.firstName) },
              { term: 'Last name', value: text(data.lastName) },
              { term: 'Company', value: text(data.companyName) },
              { term: 'Account', value: <Badge tone={data.hasAccount ? 'info' : 'neutral'}>{ACCOUNT_LABEL[data.hasAccount]}</Badge> },
              { term: 'Added', value: date(data.createdAt) },
              { term: 'Customer ID', value: code(data.id) },
            ]}
          />
        </Card>
        <Card title="In this store">
          <KeyValueList
            items={[
              { term: 'First order', value: date(data.firstOrderAt) },
              { term: 'Last order', value: date(data.lastOrderAt) },
            ]}
          />
          {data.firstOrderAt ? (
            canReadOrders ? <p><Link to={ordersLink}>See this customer's orders</Link></p> : <p className="field-help">Seeing the orders needs the order read permission in this store.</p>
          ) : (
            <p className="field-help">No orders in this store. The customer is listed through a group.</p>
          )}
          <h3>Groups</h3>
          {data.groups.length ? (
            <ul className="stack stack--tight">
              {data.groups.map((g) => (
                <li key={g.id}>
                  <Link to={`/customers?groupId=${encodeURIComponent(g.id)}`}>{g.name}</Link>
                  {g.joinedAt && <span className="text-small text-muted"> · joined <DateText value={g.joinedAt} dateStyle="medium" /></span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Not in any of this store's groups.</p>
          )}
        </Card>
      </div>
      <div className="content-grid">
        <ContactCard customer={data} />
        {data.policy?.riskScore && (
          <Card title="Risk">
            <KeyValueList
              items={[
                { term: 'Risk score', value: data.riskScore ?? none },
                { term: 'Updated', value: date(data.riskScoreUpdatedAt) },
              ]}
            />
          </Card>
        )}
      </div>
      <ContactPhonesCard storeId={storeId} customerId={customerId} />
      {hidden.length > 0 && (
        <p className="field-help">
          Not shown in this store (<Link to="/settings/customer-fields">customer field policy</Link>): {hidden.join(', ')}.
        </p>
      )}
    </>
  );
}

/** /customers/:id: one customer as this store's staff may see it (TASK-010, backend E06-T12). Read only. */
export function CustomerPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => <div key={`${storeId}:${id}`} className="stack"><CustomerDetail storeId={storeId} customerId={id} /></div>}</RequireStore>;
}

export default CustomerPage;
