import { useMemo, useState } from 'react';
import { isApiRequestError } from '@common/api/api-error.js';
import { sameCurrency } from '@common/utils/money.js';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  ErrorState,
  FormActions,
  FormErrorSummary,
  KeyValueList,
  LoadingState,
  RadioGroup,
  Select,
  TextInput,
  UnsavedChangesPrompt,
  useNotify,
  useUnsavedChanges,
} from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { RequireStore } from '../components/RequireStore.jsx';
import { SellerRatingCard } from '../components/SellerRatingCard.jsx';
import { useCurrentStore } from '../hooks/store-context.js';
import { useRegions, useSalesChannels, useStockLocationNames, useStoreSettings, useUpdateStoreSettings } from '../hooks/useStoreSettings.js';
import {
  checkDefaultLocation,
  currencyOptions,
  diffSettings,
  formFieldFor,
  missingDefaults,
  ReservationMode,
  toDraft,
  validateDraft,
} from '../utils/settings-form.js';

const MANAGE = 'store.settings.manage';
// Failures about the person's input or the store's state: shown in the form's error summary and next to fields.
const FORM_KINDS = new Set(['validation', 'unprocessable', 'conflict']);
const INVENTORY_READ = 'inventory.read';

// Form field -> control id and label, for the error summary's links.
const FIELDS = {
  addCurrencies: ['store-add-currencies', 'Add currencies'],
  addLocales: ['store-add-locales', 'Add locales'],
  defaultCurrencyCode: ['store-default-currency', 'Default currency'],
  defaultRegionId: ['store-default-region', 'Default region'],
  defaultSalesChannelId: ['store-default-channel', 'Default sales channel'],
  defaultLocationId: ['store-default-location', 'Default stock location'],
  reservationMinutes: ['store-reservation-minutes', 'Reservation expiry'],
};
const fieldIds = Object.fromEntries(Object.entries(FIELDS).map(([key, [id]]) => [key, id]));
const labels = Object.fromEntries(Object.entries(FIELDS).map(([key, [, label]]) => [key, label]));

/** Backend field errors keyed by form field ("addCurrencies[0]" -> "addCurrencies"). */
function fieldErrorsOf(error) {
  const result = {};
  for (const [path, messages] of Object.entries(error?.fieldErrors ?? {})) {
    (result[formFieldFor(path)] ??= []).push(...messages);
  }
  return result;
}

/** Options for a default that may point at something the lists do not contain (deleted, or not loaded). */
function withCurrent(options, current, missingLabel) {
  if (!current || options.some((o) => o.value === current)) return options;
  return [{ value: current, label: `${current} (${missingLabel})` }, ...options];
}

function notSet(value, options) {
  return value ? options : [{ value: '', label: 'Not set', disabled: true }, ...options];
}

// A market stall keeps the region, sales channel and stock location it was approved with (backend E03-T12 OD6):
// the backend refuses any change to them with 403, whoever asks, before the step-up (TASK-026).
const STALL_DEFAULTS =
  'This store is a market stall. It keeps the default region, sales channel and stock location of its market cluster, set when the stall was approved, so they cannot be changed here. Ask the platform team if they are wrong.';

/** `stallDefaults`: the store is a market stall, so its three checkout defaults are read-only (TASK-026). */
function SettingsForm({ storeId, settings, canEdit, canReadLocations, stallDefaults = false }) {
  const [draft, setDraft] = useState(() => toDraft(settings));
  const [clientErrors, setClientErrors] = useState(null); // { fieldErrors } from validateDraft, in the summary's shape
  const regions = useRegions();
  const channels = useSalesChannels(storeId);
  const update = useUpdateStoreSettings(storeId);
  const { notify } = useNotify();

  const body = canEdit ? diffSettings(settings, draft) : null;
  const dirty = body !== null;
  const blocker = useUnsavedChanges(dirty && !update.isPending);

  const channel = channels.data?.find((c) => c.id === draft.defaultSalesChannelId);
  const locationIds = channel?.stockLocationIds ?? [];
  const locationNames = useStockLocationNames(storeId, locationIds, { enabled: canReadLocations });

  const serverError = isApiRequestError(update.error) ? update.error : null;
  const formError = serverError && FORM_KINDS.has(serverError.kind) ? serverError : null;
  // Backend paths mapped to form fields; memoized so the summary takes focus once per failure, not per render.
  const summaryError = useMemo(() => formError && { formErrors: formError.formErrors, fieldErrors: fieldErrorsOf(formError) }, [formError]);
  const serverFieldErrors = summaryError?.fieldErrors ?? {};
  const errorFor = (key) => clientErrors?.fieldErrors[key] ?? serverFieldErrors[key];
  const locked = !canEdit || update.isPending;
  const defaultsLocked = locked || stallDefaults;

  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));
  const setChannel = (event) => {
    const next = channels.data?.find((c) => c.id === event.target.value);
    setDraft((d) => ({
      ...d,
      defaultSalesChannelId: event.target.value,
      // A location the new channel does not serve cannot stay the default; ask for one of its own.
      defaultLocationId: next && !next.stockLocationIds.includes(d.defaultLocationId) ? '' : d.defaultLocationId,
    }));
  };

  const discard = () => {
    setDraft(toDraft(settings));
    setClientErrors(null);
    update.reset();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!body) return;
    const errors = validateDraft(draft);
    // A stall's defaults are never sent, so a stale saved location must not block its other changes.
    const locationProblem = stallDefaults ? null : checkDefaultLocation(settings, draft, channels.data);
    if (locationProblem) errors.defaultLocationId = locationProblem;
    if (Object.keys(errors).length) {
      setClientErrors({ fieldErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])) });
      return;
    }
    setClientErrors(null);
    update.mutate(body, {
      onSuccess: (saved) => {
        setDraft(toDraft(saved));
        notify({ tone: 'success', title: 'Store settings saved' });
      },
      onError: (error) => {
        if (error instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not saved', body: 'Verification was cancelled. Your changes are still here.' });
      },
    });
  };

  const regionOptions = withCurrent(
    (regions.data ?? []).map((r) => ({ value: r.regionId, label: `${r.name} (${r.currencyCode})` })),
    draft.defaultRegionId,
    regions.isPending ? 'loading' : 'not found',
  );
  const channelOptions = withCurrent(
    (channels.data ?? []).map((c) => ({ value: c.id, label: c.disabled ? `${c.name} (disabled)` : c.name, disabled: c.disabled && c.id !== settings.defaultSalesChannelId })),
    draft.defaultSalesChannelId,
    channels.isPending ? 'loading' : 'not found',
  );
  const locationOptions = withCurrent(
    locationIds.map((id) => ({ value: id, label: locationNames.get(id) })),
    draft.defaultLocationId,
    channel ? 'not linked to this channel' : 'loading',
  );

  return (
    <form id="store-settings-form" className="stack" onSubmit={submit} noValidate aria-label="Store settings">
      {!canEdit && (
        <Alert tone="info" title="View only.">
          Changing these settings needs the store settings permission in this store. Ask a store owner or manager.
        </Alert>
      )}
      {settings.incomplete && (
        <Alert tone="warning" title="Setup incomplete.">
          {`Checkout cannot start for this store until it has ${missingDefaults(settings).join(', ')}.`}
        </Alert>
      )}
      {/* Access, verification and infrastructure failures; input and domain errors go to the summary below. */}
      {serverError && !formError && <ErrorState error={serverError} />}
      <FormErrorSummary error={clientErrors ?? summaryError} fieldIds={fieldIds} labels={labels} />

      <Card title="Store">
        <KeyValueList
          items={[
            { term: 'Name', value: settings.name },
            { term: 'Store ID', value: <code className="text-mono">{settings.storeId}</code> },
          ]}
        />
      </Card>

      <Card title="Currencies">
        <DataTable
          caption={`Currencies of ${settings.name}`}
          columns={[
            { id: 'code', header: 'Currency', rowHeader: true, cell: (c) => c.code },
            { id: 'precision', header: 'Decimal digits', align: 'end', cell: (c) => c.precision },
            { id: 'default', header: 'Default', cell: (c) => (sameCurrency(c.code, settings.defaultCurrencyCode) ? <Badge tone="success">Default</Badge> : 'No') },
          ]}
          rows={settings.supportedCurrencies}
          getRowId={(c) => c.code}
        />
        <div className="form-grid">
          <TextInput
            id={fieldIds.addCurrencies}
            label="Add currencies"
            help="Three-letter ISO 4217 codes, separated by commas, for example USD, EUR (upper or lower case). Currencies cannot be removed here."
            value={draft.addCurrencies}
            disabled={locked}
            onChange={set('addCurrencies')}
            error={errorFor('addCurrencies')}
            autoComplete="off"
            spellCheck={false}
          />
          <Select
            id={fieldIds.defaultCurrencyCode}
            label="Default currency"
            value={draft.defaultCurrencyCode}
            disabled={locked}
            onChange={set('defaultCurrencyCode')}
            options={notSet(draft.defaultCurrencyCode, currencyOptions(settings, draft).map((code) => ({ value: code, label: code })))}
            error={errorFor('defaultCurrencyCode')}
          />
        </div>
      </Card>

      <Card title="Locales">
        <p>
          {settings.supportedLocales.length ? (
            <>Supported: {settings.supportedLocales.map((l, i) => <span key={l}>{i > 0 && ', '}<code className="text-mono">{l}</code></span>)}</>
          ) : (
            <span className="text-muted">No locales yet.</span>
          )}
        </p>
        <TextInput
          id={fieldIds.addLocales}
          label="Add locales"
          help="Language tags, separated by commas, for example vi-VN, en-US. Locales cannot be removed here."
          value={draft.addLocales}
            disabled={locked}
          onChange={set('addLocales')}
          error={errorFor('addLocales')}
          autoComplete="off"
          spellCheck={false}
        />
      </Card>

      <Card title="Checkout defaults">
        {stallDefaults && <p className="text-muted">{STALL_DEFAULTS}</p>}
        <div className="form-grid">
          <Select
            id={fieldIds.defaultRegionId}
            label="Default region"
            help={regions.error ? 'Regions could not be loaded. Reload the page to try again.' : "The region's currency must be one of the store's currencies."}
            value={draft.defaultRegionId}
            disabled={defaultsLocked}
            onChange={set('defaultRegionId')}
            options={notSet(draft.defaultRegionId, regionOptions)}
            error={errorFor('defaultRegionId')}
          />
          <Select
            id={fieldIds.defaultSalesChannelId}
            label="Default sales channel"
            help={channels.error ? 'Sales channels could not be loaded. Reload the page to try again.' : 'Only enabled channels can become the default.'}
            value={draft.defaultSalesChannelId}
            disabled={defaultsLocked}
            onChange={setChannel}
            options={notSet(draft.defaultSalesChannelId, channelOptions)}
            error={errorFor('defaultSalesChannelId')}
          />
          <Select
            id={fieldIds.defaultLocationId}
            label="Default stock location"
            help={channel && locationIds.length === 0 ? 'This channel has no stock locations. Link one on the Sales channels page.' : 'Locations linked to the default sales channel.'}
            value={draft.defaultLocationId}
            disabled={defaultsLocked}
            onChange={set('defaultLocationId')}
            options={notSet(draft.defaultLocationId, locationOptions)}
            error={errorFor('defaultLocationId')}
          />
        </div>
      </Card>

      <Card title="Stock reservations">
        <RadioGroup
          legend="Reservation expiry"
          value={draft.reservationMode}
            disabled={locked}
          onChange={(value) => setDraft((d) => ({ ...d, reservationMode: value }))}
          options={[
            { value: ReservationMode.DEFAULT, label: 'Use the global default' },
            { value: ReservationMode.CUSTOM, label: 'Custom time for this store' },
          ]}
        />
        {draft.reservationMode === ReservationMode.CUSTOM && (
          <TextInput
            id={fieldIds.reservationMinutes}
            label="Minutes before a reservation expires"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={draft.reservationMinutes}
            disabled={locked}
            onChange={set('reservationMinutes')}
            error={errorFor('reservationMinutes')}
          />
        )}
      </Card>

      {canEdit && (
        <FormActions>
          <Button type="submit" variant="primary" icon="content-save-outline" disabled={!dirty} pending={update.isPending} pendingLabel="Saving…">
            Save changes
          </Button>
          <Button disabled={!dirty || update.isPending} onClick={discard}>Discard changes</Button>
        </FormActions>
      )}
      <UnsavedChangesPrompt blocker={blocker} />
    </form>
  );
}

function StoreSettings({ storeId }) {
  const { permissions, isMarketStall } = useCurrentStore();
  const settings = useStoreSettings(storeId);
  if (settings.isPending) return <LoadingState label="Loading store settings…" />;
  if (settings.error) return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />;
  return (
    <div className="stack">
      <SettingsForm
        storeId={storeId}
        settings={settings.data}
        canEdit={permissions.includes(MANAGE)}
        canReadLocations={permissions.includes(INVENTORY_READ)}
        stallDefaults={isMarketStall}
      />
      <SellerRatingCard storeId={storeId} />
    </div>
  );
}

/** /settings/store: the current store's settings (TASK-009, backend E03-T10). */
export function StoreSettingsPage() {
  return <RequireStore>{(storeId) => <StoreSettings key={storeId} storeId={storeId} />}</RequireStore>;
}

export default StoreSettingsPage;
