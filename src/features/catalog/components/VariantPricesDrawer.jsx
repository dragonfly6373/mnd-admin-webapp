import { useMemo, useState } from 'react';
import { ErrorKind, isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Drawer, ErrorState, FormErrorSummary, IconButton, LoadingState, Select, TextInput, useNotify } from '@common/components/ui';
import { formatMoney } from '@common/utils/format.js';
import { useStoreSettings } from '@features/storeconfig';
import { useReplaceVariantPrices, useVariantPrices } from '../hooks/useCatalog.js';
import { FORM_ERROR_KINDS, mapFieldErrors, reachOf, toSummary } from '../utils/catalog-copy.js';
import { WriteError } from './WriteError.jsx';
import { checkPrices, digitsFor, errorKey, MAX_PRICES, newPriceRow, PRICE_FIELD_LABELS, priceFieldFor, priceSignature, toPriceRows } from '../utils/price-form.js';

const fieldId = (key) => `variant-${key.replaceAll('.', '-')}`;
const NO_PRECISIONS = new Map();

/** 403 and 404 on the price routes are about reach, not the form: the backend's owner and stall rules (E04-T13). */
const REACH = {
  [ErrorKind.FORBIDDEN]: {
    title: 'This store cannot manage these prices.',
    body: 'Prices need the pricing permission in the current store. A market stall can price only its own products, not shared ones.',
  },
  [ErrorKind.NOT_FOUND]: {
    title: 'This variant was not found.',
    body: 'It may have been deleted, or the product belongs to another store. Only the store that owns a product can see its prices.',
  },
};

/**
 * A variant's base prices (`GET`/`PUT …/variants/{id}/prices`, TASK-008 slice 1). The backend asks for
 * `pricing.manage` (or `platform.pricing.manage`) for the read too, so without it the drawer explains instead of
 * showing prices. Saving replaces every base price of the variant. A market stall reads and writes a shared product's
 * prices only with the platform code (`stallShared`, TASK-026): the read is stall-guarded too, so nothing is sent.
 */
export function VariantPricesDrawer({ storeId, product, variant, canManagePrices, ownedElsewhere = false, stallShared = false, onClose }) {
  const prices = useVariantPrices(storeId, product.id, variant.id, { enabled: canManagePrices });
  const settings = useStoreSettings(storeId);
  const [pending, setPending] = useState(false);

  const currencies = settings.data?.supportedCurrencies ?? [];
  const precisions = useMemo(() => (settings.data ? new Map(settings.data.supportedCurrencies.map((c) => [c.code, c.precision])) : NO_PRECISIONS), [settings.data]);
  const close = () => !pending && onClose();

  let content;
  if (!canManagePrices && ownedElsewhere) {
    // The owner rule (E04-T12): the price routes answer 404 to every other store, so nothing is read.
    content = (
      <Alert tone="info" title="Prices are not shown to you.">
        This product belongs to another store. Only the store that owns a product can see and change its prices.
      </Alert>
    );
  } else if (!canManagePrices && stallShared) {
    // The stall rule (E04-T12): a stall's store code does not reach a shared product's prices, read included.
    content = (
      <Alert tone="info" title="Prices are not shown to you.">
        This product is shared by every store. A market stall can see and change prices only of products it owns. The platform team can change these.
      </Alert>
    );
  } else if (!canManagePrices) {
    content = (
      <Alert tone="info" title="Prices are not shown to you.">
        Viewing and changing prices needs the pricing permission in this store (pricing.manage). Ask a store owner if you need it.
      </Alert>
    );
  } else if (prices.isPending || settings.isPending) {
    content = <LoadingState label="Loading prices…" />;
  } else if (prices.isError) {
    content = reachOf(prices.error, REACH) ? <WriteError error={prices.error} reach={REACH} /> : <ErrorState error={prices.error} onRetry={() => prices.refetch()} />;
  } else {
    content = (
      <PricesForm
        storeId={storeId}
        product={product}
        variant={variant}
        saved={prices.data}
        currencies={currencies}
        defaultCurrency={settings.data?.defaultCurrencyCode ?? currencies[0]?.code ?? ''}
        precisions={precisions}
        onPendingChange={setPending}
        onClose={onClose}
      />
    );
  }

  return (
    <Drawer open title={`Prices for ${variant.title}`} onClose={close}>
      {content}
    </Drawer>
  );
}

function PricesForm({ storeId, product, variant, saved, currencies, defaultCurrency, precisions, onPendingChange, onClose }) {
  const [rows, setRows] = useState(() => toPriceRows(saved.prices, precisions));
  const [initial] = useState(() => priceSignature(rows));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const replace = useReplaceVariantPrices(storeId, product.id);
  const { notify } = useNotify();

  const unknown = isUnknownOutcome(replace.error);
  const locked = replace.isPending || unknown;
  const changed = priceSignature(rows) !== initial;
  const serverError = isApiRequestError(replace.error) ? replace.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, priceFieldFor) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (index, field) => shown?.fieldErrors[errorKey(index, field)];

  const fieldIds = { prices: 'variant-prices-add' };
  const labels = { prices: 'Prices' };
  rows.forEach((_, index) => {
    for (const [field, label] of Object.entries(PRICE_FIELD_LABELS)) {
      fieldIds[errorKey(index, field)] = fieldId(errorKey(index, field));
      labels[errorKey(index, field)] = `Price ${index + 1} ${label}`;
    }
  });

  const edit = (update) => {
    setRows(update);
    if (replace.error && !unknown) replace.reset();
  };
  const set = (key, field) => (event) => edit((all) => all.map((row) => (row.key === key ? { ...row, [field]: event.target.value } : row)));

  const send = (body) => {
    setSentBody(body);
    onPendingChange(true);
    replace.mutate(
      { variantId: variant.id, body },
      {
        onSuccess: (result) => {
          notify({
            tone: result.prices.length ? 'success' : 'warning',
            title: 'Prices saved',
            body: result.prices.length ? `${variant.title} has ${result.prices.length} price(s).` : `${variant.title} has no prices, so storefronts do not list it.`,
          });
          onClose();
        },
        onSettled: () => onPendingChange(false),
      },
    );
  };

  const submit = (event) => {
    event.preventDefault();
    if (unknown) return send(sentBody);
    if (!changed) return undefined;
    const { errors, body } = checkPrices(rows, precisions);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  const currencyOptions = (code) => {
    const codes = [...new Set([...currencies.map((c) => c.code), ...(code ? [code.toUpperCase()] : [])])];
    return [{ value: '', label: 'Choose a currency' }, ...codes.map((c) => ({ value: c, label: c }))];
  };

  return (
    <form className="stack" onSubmit={submit} noValidate aria-label="Variant prices">
      {saved.priceSetId && <p className="text-small text-muted">Price set ID: <span className="text-mono">{saved.priceSetId}</span> (price lists refer to it).</p>}
      <Alert tone="info">
        Saving replaces every base price of this variant. Use minimum and maximum quantities for tiered prices; both are inclusive, and an empty bound is open.
      </Alert>
      {unknown && (
        <Alert tone="danger" live="assertive" title="No answer from the server.">
          The prices may or may not have been saved. Send them again: saving the same prices twice changes nothing.
        </Alert>
      )}
      {serverError && !formError && !unknown && <WriteError error={serverError} reach={REACH} />}
      <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
      <fieldset className="stack fieldset--plain" disabled={locked}>
        <legend className="visually-hidden">Base prices</legend>
        {rows.length === 0 && (
          <Alert tone={saved.prices.length ? 'warning' : 'info'}>
            {saved.prices.length ? 'Saving with no prices removes every price. Storefronts do not list a variant without prices.' : 'This variant has no prices yet, so storefronts do not list it.'}
          </Alert>
        )}
        {rows.map((row, index) => {
          const currency = row.currencyCode.trim().toUpperCase();
          const digits = currency ? digitsFor(precisions, currency) : null;
          const preview = digits !== null && row.amount.trim() && !errorFor(index, 'amount') ? formatMoney(row.amount.trim().replace(',', '.'), currency, { digits }) : null;
          const id = (field) => fieldId(errorKey(index, field));
          return (
            <fieldset key={row.key} className="stack">
              <legend>Price {index + 1}</legend>
              <div className="form-grid">
                {currencies.length ? (
                  <Select id={id('currencyCode')} label="Currency" required value={currency} onChange={set(row.key, 'currencyCode')} options={currencyOptions(currency)} error={errorFor(index, 'currencyCode')} />
                ) : (
                  <TextInput id={id('currencyCode')} label="Currency" required maxLength={16} value={row.currencyCode} onChange={set(row.key, 'currencyCode')} error={errorFor(index, 'currencyCode')} spellCheck={false} autoComplete="off" help="A three-letter code, such as VND." />
                )}
                <TextInput id={id('amount')} label="Amount" required inputMode="decimal" value={row.amount} onChange={set(row.key, 'amount')} error={errorFor(index, 'amount')} help={preview ?? (digits === 0 ? 'Whole amounts only.' : undefined)} autoComplete="off" />
                <TextInput id={id('minQuantity')} label="Minimum quantity" inputMode="decimal" value={row.minQuantity} onChange={set(row.key, 'minQuantity')} error={errorFor(index, 'minQuantity')} autoComplete="off" />
                <TextInput id={id('maxQuantity')} label="Maximum quantity" inputMode="decimal" value={row.maxQuantity} onChange={set(row.key, 'maxQuantity')} error={errorFor(index, 'maxQuantity')} autoComplete="off" />
              </div>
              <div className="inline">
                <IconButton icon="delete-outline" label={`Remove price ${index + 1}`} onClick={() => edit((all) => all.filter((r) => r.key !== row.key))} />
              </div>
            </fieldset>
          );
        })}
        {rows.length < MAX_PRICES && (
          <div className="inline">
            <Button id="variant-prices-add" icon="plus" onClick={() => edit((all) => [...all, newPriceRow(all.at(-1)?.currencyCode || defaultCurrency)])}>
              Add price
            </Button>
          </div>
        )}
      </fieldset>
      <div className="inline">
        <Button type="submit" variant="primary" icon="content-save-outline" pending={replace.isPending} pendingLabel="Saving…" disabled={!changed && !unknown}>
          {unknown ? 'Send again' : 'Save prices'}
        </Button>
        <Button disabled={replace.isPending} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
