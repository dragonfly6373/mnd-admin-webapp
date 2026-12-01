import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import {
  Alert,
  Button,
  DataTable,
  Drawer,
  EmptyState,
  ErrorState,
  FilterBar,
  FormErrorSummary,
  Pagination,
  SearchInput,
  TextInput,
  useNotify,
  useUrlFilters,
} from '@common/components/ui';
import { RequireStore } from '@features/storeconfig';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useSaveStockLocation, useStockLocations } from '../hooks/useInventory.js';
import { FORM_ERROR_KINDS, mapFieldErrors, toSummary } from '../utils/catalog-copy.js';
import { addressLine, createLocationBody, locationFieldFor, toLocationDraft, updateLocationBody, validateLocation } from '../utils/inventory-form.js';

const LIMIT = 20;
const FIELDS = [
  ['address1', 'Street address'],
  ['address2', 'Address line 2'],
  ['company', 'Company'],
  ['wardId', 'Ward'],
  ['districtId', 'District'],
  ['city', 'City'],
  ['province', 'Province'],
  ['provinceId', 'Province code'],
  ['postalCode', 'Postal code'],
  ['countryCode', 'Country code'],
  ['phone', 'Phone'],
];
const labels = Object.fromEntries([['name', 'Name'], ...FIELDS]);
const ids = Object.fromEntries(Object.keys(labels).map((k) => [k, `location-${k}`]));

function LocationDrawer({ storeId, location, onClose }) {
  const [draft, setDraft] = useState(() => toLocationDraft(location));
  const [clientErrors, setClientErrors] = useState(null);
  const save = useSaveStockLocation(storeId);
  const { notify } = useNotify();
  const body = location ? updateLocationBody(location, draft) : createLocationBody(draft);
  const changed = location ? body !== null : true;
  const serverError = isApiRequestError(save.error) ? save.error : null;
  const formError = serverError && FORM_ERROR_KINDS.has(serverError.kind) ? serverError : null;
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: mapFieldErrors(formError, locationFieldFor) }, [formError]);
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? summaryError?.fieldErrors[key];
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const pending = save.isPending;

  const submit = (event) => {
    event.preventDefault();
    if (!changed) return;
    const errors = validateLocation(draft, location);
    if (Object.keys(errors).length) return setClientErrors(toSummary(errors));
    setClientErrors(null);
    save.mutate(
      { locationId: location?.id, body },
      {
        onSuccess: (saved) => {
          notify({ tone: 'success', title: location ? 'Location saved' : 'Location created', body: saved.name });
          onClose();
        },
      },
    );
    return undefined;
  };

  return (
    <Drawer open title={location ? `Edit ${location.name}` : 'New stock location'} onClose={() => !pending && onClose()}>
      <form className="stack" onSubmit={submit} noValidate aria-label={location ? 'Edit stock location' : 'New stock location'}>
        <Alert tone="info">Stock locations are shared by every store. A location cannot be deleted.</Alert>
        {serverError && !formError && <ErrorState error={serverError} />}
        <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={ids} labels={labels} />
        <fieldset className="stack fieldset--plain" disabled={pending}>
          <legend className="visually-hidden">Stock location</legend>
          <TextInput id={ids.name} label="Name" required maxLength={255} value={draft.name} onChange={set('name')} error={errorFor('name')} data-autofocus />
          <fieldset className="stack">
            <legend>Address</legend>
            <p className="field-help">{location?.address ? 'Street address and country code are required.' : 'Optional. With an address, the street address and country code are required.'}</p>
            <div className="form-grid">
              {FIELDS.map(([key, label]) => (
                <TextInput
                  key={key}
                  id={ids[key]}
                  label={label}
                  maxLength={key === 'countryCode' ? 2 : 255}
                  value={draft[key]}
                  onChange={set(key)}
                  error={errorFor(key)}
                  type={key === 'phone' ? 'tel' : 'text'}
                  autoComplete="off"
                />
              ))}
            </div>
          </fieldset>
        </fieldset>
        <div className="inline">
          <Button type="submit" variant="primary" icon="content-save-outline" pending={pending} pendingLabel="Saving…" disabled={!changed}>
            {location ? 'Save location' : 'Create location'}
          </Button>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}

function LocationList({ storeId }) {
  // Stock locations are shared by every store: in a market stall only a platform code writes them (E09-T08).
  const { canManageLocations: canManage, canManageInventory, isMarketStall } = useCatalogAccess();
  const { filters, setFilters, reset } = useUrlFilters({ q: '', page: '0' });
  const page = Number(filters.page) || 0;
  const locations = useStockLocations(storeId, { q: filters.q, page, limit: LIMIT });
  const [editing, setEditing] = useState(null); // { id } or { id: null }
  const rows = locations.data?.rows ?? [];
  const editingLocation = editing?.id ? rows.find((l) => l.id === editing.id) : null;
  const active = filters.q ? [{ key: 'q', label: `Search: ${filters.q}`, onRemove: () => setFilters({ q: '' }) }] : [];

  return (
    <div className="stack">
      {canManage && (
        <PageActions>
          <Button variant="primary" icon="plus" onClick={() => setEditing({ id: null })}>New stock location</Button>
        </PageActions>
      )}
      {isMarketStall && canManageInventory && !canManage && (
        <Alert tone="info">
          This store is a market stall. Stock locations are shared by every store, so they can be created and changed only by the platform team.
        </Alert>
      )}
      <FilterBar label="Stock location filters" active={active} onClearAll={reset}>
        <SearchInput label="Search" placeholder="Name" value={filters.q} onChange={(text) => setFilters({ q: text.slice(0, 100) }, { replace: true })} />
      </FilterBar>
      <DataTable
        caption="Stock locations (shared by every store)"
        columns={[
          { id: 'name', header: 'Location', rowHeader: true, cell: (l) => <strong>{l.name}</strong> },
          { id: 'address', header: 'Address', cell: (l) => addressLine(l.address) || <span className="text-muted">None</span> },
          { id: 'id', header: 'ID', cell: (l) => <code className="text-mono">{l.id}</code> },
        ]}
        rows={rows}
        getRowLabel={(l) => `location ${l.name}`}
        loading={locations.isFetching}
        error={locations.error}
        onRetry={() => locations.refetch()}
        rowActions={canManage ? (l) => [{ id: 'edit', label: 'Edit', icon: 'pencil-outline', onSelect: () => setEditing({ id: l.id }) }] : undefined}
        empty={
          <EmptyState
            title={active.length ? 'No locations match' : 'No stock locations yet'}
            actions={active.length ? <Button onClick={reset}>Clear search</Button> : canManage ? <Button onClick={() => setEditing({ id: null })}>New stock location</Button> : null}
          >
            <p className="text-muted">Warehouses and shops where stock is kept. Link them to sales channels under Settings.</p>
          </EmptyState>
        }
      />
      {locations.data && locations.data.total > 0 && (
        <Pagination label="Stock location pages" page={page} limit={LIMIT} total={locations.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
      {editing && (editing.id === null || editingLocation) && (
        <LocationDrawer key={editing.id ?? 'new'} storeId={storeId} location={editingLocation} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

/** /inventory/locations (TASK-007, backend E04-T09 S3; stall guard E09-T08). */
export function StockLocationsPage() {
  return <RequireStore>{(storeId) => <LocationList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default StockLocationsPage;
