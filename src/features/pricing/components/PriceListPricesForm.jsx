import { useEffect, useMemo, useState } from 'react';
import { isApiRequestError, isUnknownOutcome } from '@common/api/api-error.js';
import { Alert, Button, Card, DataTable, ErrorState, FormErrorSummary, IconButton, Select, TextInput, useNotify } from '@common/components/ui';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '@common/utils/form-errors.js';
import { formatMoney } from '@common/utils/format.js';
import { useReplacePriceListPrices } from '../hooks/usePricing.js';
import { checkPrices, MAX_PRICES, newPriceRow, PRICE_FIELD_LABELS, priceSignature, toPriceRows } from '../utils/price-list-form.js';
import { errorKey, pathKey } from '../utils/pricing-form.js';
import { reachOf } from '../utils/pricing-copy.js';
import { WriteError } from './WriteError.jsx';

const fieldId = (key) => `price-list-price-${key.replaceAll('.', '-')}`;

/**
 * The rule-free prices of a price list (`PUT /price-lists/{id}/prices`): saving replaces all of them, and an empty
 * list clears them. Prices that carry price rules are shown read-only and stay as they are (backend E05-T11). A
 * `409` is a price set owned by a product's owner (`priceSetOwned`) or an overlapping range, shown as the backend says.
 */
export function PriceListPricesForm({ storeId, priceList, currencies, defaultCurrency, precisions, onDirtyChange }) {
  const [rows, setRows] = useState(() => toPriceRows(priceList.prices, precisions));
  const [initial, setInitial] = useState(() => priceSignature(rows));
  const [clientErrors, setClientErrors] = useState(null);
  const [sentBody, setSentBody] = useState(null);
  const replace = useReplacePriceListPrices(storeId, priceList.id);
  const { notify } = useNotify();
  const ruled = priceList.prices.filter((p) => p.hasRules);

  const unknown = isUnknownOutcome(replace.error);
  const locked = replace.isPending || unknown;
  const dirty = priceSignature(rows) !== initial;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const serverError = isApiRequestError(replace.error) ? replace.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, pathKey) }, [formError]);
  const shown = clientErrors ?? summaryError;
  const errorFor = (index, field) => shown?.fieldErrors[errorKey('prices', index, field)];

  const fieldIds = { prices: 'price-list-prices-add' };
  const labels = { prices: 'Prices' };
  rows.forEach((_, index) => {
    for (const [field, label] of Object.entries(PRICE_FIELD_LABELS)) {
      fieldIds[errorKey('prices', index, field)] = fieldId(errorKey('prices', index, field));
      labels[errorKey('prices', index, field)] = `Price ${index + 1} ${label}`;
    }
  });

  const edit = (update) => {
    setRows(update);
    if (replace.error && !unknown) replace.reset();
  };
  const set = (key, field) => (event) => edit((all) => all.map((row) => (row.key === key ? { ...row, [field]: event.target.value } : row)));

  const send = (body) => {
    setSentBody(body);
    replace.mutate(body, {
      onSuccess: (detail) => {
        notify({ tone: 'success', title: 'Prices saved', body: `${detail.title} has ${detail.prices.length} price(s).` });
        setInitial(priceSignature(rows));
      },
    });
  };

  const submit = (event) => {
    event.preventDefault();
    if (unknown) return send(sentBody);
    if (!dirty) return undefined;
    const { errors, body } = checkPrices(rows, precisions);
    if (!body) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    return send(body);
  };

  const currencyOptions = (code) => [{ value: '', label: 'Choose a currency' }, ...[...new Set([...currencies.map((c) => c.code), ...(code ? [code] : [])])].map((c) => ({ value: c, label: c }))];

  return (
    <Card title="Prices">
      <form className="stack" onSubmit={submit} noValidate aria-label="Price list prices">
        <Alert tone="info">
          Saving replaces every price below. Each price names a price set: the price set ID of a variant is shown with its prices in the catalog. A price set of a store-owned product cannot be priced here. Minimum and maximum quantities are inclusive and an empty bound is open.
        </Alert>
        {unknown && (
          <Alert tone="danger" live="assertive" title="No answer from the server.">
            The prices may or may not have been saved. Send them again: saving the same prices twice changes nothing.
          </Alert>
        )}
        {serverError && !formError && !unknown && (reachOf(serverError) ? <WriteError error={serverError} /> : <ErrorState error={serverError} />)}
        <FormErrorSummary error={shown} fieldIds={fieldIds} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={locked}>
          <legend className="visually-hidden">Prices</legend>
          {rows.length === 0 && <Alert tone="info">This price list has no prices of its own yet.</Alert>}
          {rows.map((row, index) => {
            const currency = row.currencyCode.trim().toUpperCase();
            const digits = precisions.get(currency);
            const preview = digits !== undefined && row.amount.trim() && !errorFor(index, 'amount') ? formatMoney(row.amount.trim().replace(',', '.'), currency, { digits }) : null;
            const fid = (field) => fieldId(errorKey('prices', index, field));
            return (
              <fieldset key={row.key} className="stack">
                <legend>Price {index + 1}</legend>
                <div className="form-grid">
                  <TextInput id={fid('priceSetId')} label="Price set ID" required maxLength={255} value={row.priceSetId} onChange={set(row.key, 'priceSetId')} error={errorFor(index, 'priceSetId')} spellCheck={false} autoComplete="off" />
                  {currencies.length ? (
                    <Select id={fid('currencyCode')} label="Currency" required value={currency} onChange={set(row.key, 'currencyCode')} options={currencyOptions(currency)} error={errorFor(index, 'currencyCode')} />
                  ) : (
                    <TextInput id={fid('currencyCode')} label="Currency" required maxLength={3} value={row.currencyCode} onChange={set(row.key, 'currencyCode')} error={errorFor(index, 'currencyCode')} spellCheck={false} autoComplete="off" />
                  )}
                  <TextInput id={fid('amount')} label="Amount" required inputMode="decimal" value={row.amount} onChange={set(row.key, 'amount')} error={errorFor(index, 'amount')} help={preview ?? (digits === 0 ? 'Whole amounts only.' : undefined)} autoComplete="off" />
                  <TextInput id={fid('minQuantity')} label="Minimum quantity" inputMode="decimal" value={row.minQuantity} onChange={set(row.key, 'minQuantity')} error={errorFor(index, 'minQuantity')} autoComplete="off" />
                  <TextInput id={fid('maxQuantity')} label="Maximum quantity" inputMode="decimal" value={row.maxQuantity} onChange={set(row.key, 'maxQuantity')} error={errorFor(index, 'maxQuantity')} autoComplete="off" />
                </div>
                <div className="inline">
                  <IconButton icon="delete-outline" label={`Remove price ${index + 1}`} onClick={() => edit((all) => all.filter((r) => r.key !== row.key))} />
                </div>
              </fieldset>
            );
          })}
          {rows.length < MAX_PRICES && (
            <div className="inline">
              <Button id="price-list-prices-add" icon="plus" onClick={() => edit((all) => [...all, newPriceRow(all.at(-1)?.currencyCode || defaultCurrency)])}>Add price</Button>
            </div>
          )}
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={replace.isPending} pendingLabel="Saving…" disabled={!dirty && !unknown}>
            {unknown ? 'Send again' : 'Save prices'}
          </Button>
        </div>
      </form>
      {ruled.length > 0 && (
        <DataTable
          caption="Prices with price rules (read only; saving leaves them as they are)"
          columns={[
            { id: 'set', header: 'Price set', rowHeader: true, cell: (p) => <span className="text-mono">{p.priceSetId}</span> },
            { id: 'amount', header: 'Amount', align: 'end', cell: (p) => formatMoney(p.amount, p.currencyCode, { digits: precisions.get(p.currencyCode) }) },
            { id: 'qty', header: 'Quantity', cell: (p) => `${p.minQuantity ?? '0'} – ${p.maxQuantity ?? 'no limit'}` },
          ]}
          rows={ruled}
          getRowLabel={(p) => `price in set ${p.priceSetId}`}
        />
      )}
    </Card>
  );
}
