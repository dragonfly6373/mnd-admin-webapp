import { useEffect, useMemo, useRef, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Drawer, EmptyState, ErrorState, FormErrorSummary, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { useStockLocationList, useStoreSettings } from '@features/storeconfig';
import { useFulfillmentAccess, usePlanFulfillment, useShippingOptionsById } from '../hooks/useFulfillments.js';
import { FulfillmentCodes, PROVIDER_REQUEST } from '../utils/fulfillment-copy.js';
import { checkPlan, MethodProblem, methodChoices, newPlanKey, plannableItems, toPlanDraft } from '../utils/fulfillment-plan.js';

const PROBLEM = {
  [MethodProblem.NO_OPTION]: 'was not made from a shipping option',
  [MethodProblem.UNKNOWN_OPTION]: 'names a shipping option that is no longer listed',
  [MethodProblem.NO_PROVIDER]: 'names a shipping option without a provider',
};
const methodName = (method) => method.name || method.shippingOptionId || method.id;

/** The server's field paths (`items[0].quantity`) on the form's own (`quantity.<orderItemId>`). Module level: stable. */
function serverSummary(error, body) {
  const fieldErrors = {};
  for (const [path, messages] of Object.entries(error.fieldErrors ?? {})) {
    const match = /^items\[(\d+)\]\.quantity$/.exec(path);
    const item = match && body?.items[Number(match[1])];
    if (item) fieldErrors[`quantity.${item.orderItemId}`] = messages;
    else if (path === 'locationId') fieldErrors.locationId = messages;
  }
  const mapped = Object.keys(fieldErrors).length;
  const formErrors = error.formErrors?.length ? error.formErrors : mapped ? [] : [error.message];
  return { formErrors, fieldErrors };
}

const FORM_KINDS = new Set(['validation', 'conflict', 'unprocessable']);

function PlanForm({ storeId, order, choices, locations, defaultLocationId, onPendingChange, onClose }) {
  const [draft, setDraft] = useState(() => toPlanDraft(order, choices, locations.some((l) => l.id === defaultLocationId) ? defaultLocationId : locations.length === 1 ? locations[0].id : ''));
  const [key] = useState(newPlanKey); // one key per opening of the planner (one user intent)
  const [sent, setSent] = useState(null); // the body of an attempt whose outcome is not known yet
  const [clientErrors, setClientErrors] = useState(null);
  const plan = usePlanFulfillment(storeId, order.id);
  const { notify } = useNotify();
  // The form replaces a loading state inside the open drawer, after the drawer placed its first focus: move it here.
  const firstField = useRef(null);
  useEffect(() => firstField.current?.focus(), []);
  const items = plannableItems(order);
  const error = isApiRequestError(plan.error) ? plan.error : null;
  const lastBody = plan.variables?.body;
  const fromServer = useMemo(() => (error && FORM_KINDS.has(error.kind) ? serverSummary(error, lastBody) : null), [error, lastBody]);
  const frozen = sent !== null;
  const summary = clientErrors ?? (frozen || plan.isPending ? null : fromServer);
  const errorFor = (path) => summary?.fieldErrors[path]?.[0];

  const send = (body) => {
    onPendingChange(true);
    plan.mutate(
      { body, key },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: 'Fulfillment planned', body: saved.id });
          onClose();
        },
        onError: (failure) => {
          // A definite answer to a resend unlocks the form again; only an unknown one keeps it locked.
          setSent(isUnknownOutcome(failure) ? body : null);
          if (failure?.kind === 'not-found') {
            notify({ tone: 'warning', title: 'Fulfillment not planned', body: 'This order is no longer in this store. The order has been refreshed.' });
            onClose();
          }
        },
        onSettled: () => onPendingChange(false),
      },
    );
  };

  const submit = (event) => {
    event.preventDefault();
    if (frozen) return send(sent);
    const checked = checkPlan(draft, order, choices);
    if (checked.errors) return setClientErrors(checked.errors);
    setClientErrors(null);
    return send(checked.body);
  };

  const setQuantity = (id) => (e) => setDraft((d) => ({ ...d, quantities: { ...d.quantities, [id]: e.target.value } }));
  const fieldIds = { locationId: 'plan-location', methodId: 'plan-method', ...Object.fromEntries(items.map(({ item }) => [`quantity.${item.orderItemId}`, `plan-qty-${item.orderItemId}`])) };
  const labels = { locationId: 'Stock location', methodId: 'Shipping method', ...Object.fromEntries(items.map(({ item }) => [`quantity.${item.orderItemId}`, item.title || item.sku || item.orderItemId])) };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      {frozen && (
        <Alert tone="danger" live="assertive" title="No answer from the server.">
          The fulfillment may or may not have been planned. Send the same plan again: the server plans it only once.
        </Alert>
      )}
      {error?.kind === 'forbidden' && (
        <Alert tone="danger" live="assertive">
          You cannot plan fulfillments in this store. It needs <code className="text-mono">{FulfillmentCodes.WAREHOUSE}</code>.
        </Alert>
      )}
      <FormErrorSummary error={summary} fieldIds={fieldIds} labels={labels} />
      <fieldset className="stack fieldset--plain" disabled={plan.isPending || frozen}>
        <legend className="visually-hidden">Fulfillment plan</legend>
        <Select
          id="plan-location"
          label="Stock location"
          help="Where the items leave from. It must be the location their stock is reserved at."
          required
          value={draft.locationId}
          onChange={(e) => setDraft((d) => ({ ...d, locationId: e.target.value }))}
          error={errorFor('locationId')}
          options={[{ value: '', label: 'Choose a location' }, ...locations.map((l) => ({ value: l.id, label: l.name || l.id }))]}
          ref={firstField}
        />
        <Select
          id="plan-method"
          label="Shipping method"
          help="The provider comes from the method’s shipping option."
          required
          value={draft.methodId}
          onChange={(e) => setDraft((d) => ({ ...d, methodId: e.target.value }))}
          error={errorFor('methodId')}
          options={[
            { value: '', label: 'Choose a shipping method' },
            ...choices.map((c) => ({
              value: c.method.id,
              label: c.problem ? `${methodName(c.method)} (no provider)` : `${methodName(c.method)} · ${c.providerId}`,
              disabled: Boolean(c.problem),
            })),
          ]}
        />
        {items.map(({ item, remaining }) => (
          <TextInput
            key={item.orderItemId}
            id={`plan-qty-${item.orderItemId}`}
            label={`Quantity: ${item.title || item.sku || item.orderItemId}${item.variantTitle ? ` (${item.variantTitle})` : ''}`}
            help={`Not yet fulfilled: ${remaining}. Leave 0 to keep this line for another fulfillment.`}
            inputMode="decimal"
            autoComplete="off"
            value={draft.quantities[item.orderItemId] ?? ''}
            onChange={setQuantity(item.orderItemId)}
            error={errorFor(`quantity.${item.orderItemId}`)}
          />
        ))}
      </fieldset>
      <div className="inline">
        <Button type="submit" variant="primary" icon="plus" pending={plan.isPending} pendingLabel="Planning…">
          {frozen ? 'Send again' : 'Plan fulfillment'}
        </Button>
        <Button disabled={plan.isPending} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

/** Why no plan can be made from this order: no shipping method names a provider (see the ADMIN-REQ). */
function NoProvider({ choices }) {
  return (
    <Alert tone="warning" title="The provider cannot be found from this order.">
      <p>A fulfillment needs its provider, and the admin can only take it from the order’s shipping method.</p>
      {choices.length ? (
        <ul className="stack stack--tight">
          {choices.map((c) => <li key={c.method.id}>{methodName(c.method)} {PROBLEM[c.problem]}.</li>)}
        </ul>
      ) : (
        <p>This order has no shipping method.</p>
      )}
      <p className="text-small">Provider reads are requested from the backend: {PROVIDER_REQUEST}.</p>
    </Alert>
  );
}

function PlanBody({ storeId, order, onPendingChange, onClose }) {
  const { canReadLocations } = useFulfillmentAccess();
  const optionIds = order.shippingMethods.map((m) => m.shippingOptionId).filter(Boolean);
  const options = useShippingOptionsById(storeId, optionIds);
  const locations = useStockLocationList(storeId, { enabled: canReadLocations });
  const settings = useStoreSettings(storeId);

  if (!canReadLocations) {
    return (
      <Alert tone="info" title="Choosing a location needs another permission.">
        Planning needs the store’s stock locations, which need <code className="text-mono">{FulfillmentCodes.INVENTORY_READ}</code> in this store.
      </Alert>
    );
  }
  if (!plannableItems(order).length) {
    return (
      <EmptyState title="Nothing left to fulfill">
        <p className="text-muted">Every line of this order is already in a fulfillment. Cancel one to plan its items again.</p>
      </EmptyState>
    );
  }
  const lookup = optionIds.length ? options : { data: new Map() };
  if (lookup.error) return <ErrorState error={lookup.error} onRetry={() => options.refetch()} />;
  if (locations.error) return <ErrorState error={locations.error} onRetry={() => locations.refetch()} />;
  if (!lookup.data || !locations.data || settings.isPending) return <LoadingState label="Loading shipping options and locations…" />;

  const choices = methodChoices(order, lookup.data);
  if (!choices.some((c) => !c.problem)) return <NoProvider choices={choices} />;
  if (!locations.data.rows.length) {
    return (
      <EmptyState title="No stock locations">
        <p className="text-muted">This store has no stock location to fulfill from.</p>
      </EmptyState>
    );
  }
  return (
    <PlanForm
      storeId={storeId}
      order={order}
      choices={choices}
      locations={locations.data.rows}
      defaultLocationId={settings.data?.defaultLocationId}
      onPendingChange={onPendingChange}
      onClose={onClose}
    />
  );
}

/**
 * "Plan fulfillment" for one order (backend E09-T06): location, shipping method (which gives the provider) and the
 * quantity of each line still unfulfilled. One Idempotency-Key per opening; an unknown outcome locks the form and
 * offers only the same plan again.
 */
export function PlanFulfillmentDrawer({ storeId, order, onClose }) {
  const [pending, setPending] = useState(false);
  return (
    <Drawer open title="Plan a fulfillment" description="Choose what leaves together, and from where." onClose={() => !pending && onClose()}>
      <PlanBody storeId={storeId} order={order} onPendingChange={setPending} onClose={onClose} />
    </Drawer>
  );
}
