import { Link } from 'react-router';
import { PageActions } from '@common/components/layout/PageChrome.jsx';
import { Button, DataTable, DateText, EmptyState, FilterBar, LinkButton, Pagination, SearchInput, Select, StatusBadge, SavedViewControls, useUrlFilters } from '@common/components/ui';
import { pickFilters, useApplySavedFilters } from '@common/hooks/useSavedFilterKeys.js';
import { RequireStore, useSalesChannels } from '@features/storeconfig';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useAllCategories, useCollections, useProducts } from '../hooks/useCatalog.js';
import { MAX_PAGE } from '../api/catalog-api.js';
import { pathLabel } from '../utils/category-tree.js';
import { PRODUCT_STATUS, PRODUCT_STATUS_OPTIONS } from '../utils/catalog-copy.js';

const LIMIT = 20;
const SAVED_KEYS = ['status', 'categoryId', 'collectionId'];
const DEFAULTS = { q: '', status: '', categoryId: '', collectionId: '', salesChannelId: '', page: '0' };

function ProductList({ storeId }) {
  const { canManageCatalog } = useCatalogAccess();
  const { filters, setFilters, reset, isDefault } = useUrlFilters(DEFAULTS);
  const applyView = useApplySavedFilters(setFilters, SAVED_KEYS);
  const page = Number(filters.page) || 0;
  const { q, status, categoryId, collectionId, salesChannelId } = filters;
  const products = useProducts(storeId, { q, status, categoryId, collectionId, salesChannelId, page, limit: LIMIT });
  const categories = useAllCategories(storeId);
  const collections = useCollections(storeId, { page: 0, limit: MAX_PAGE }, { picker: true });
  const channels = useSalesChannels(storeId);

  const categoryRows = categories.data?.rows ?? [];
  const collectionRows = collections.data?.rows ?? [];
  const channelRows = channels.data ?? [];
  const nameOf = (rows, id, key = 'name') => rows.find((r) => r.id === id)?.[key] ?? id;
  const collectionName = (id) => nameOf(collectionRows, id, 'title');

  const active = [
    q && { key: 'q', label: `Search: ${q}`, onRemove: () => setFilters({ q: '' }) },
    status && { key: 'status', label: `Status: ${PRODUCT_STATUS[status]?.label ?? status}`, onRemove: () => setFilters({ status: '' }) },
    categoryId && { key: 'categoryId', label: `Category: ${nameOf(categoryRows, categoryId)}`, onRemove: () => setFilters({ categoryId: '' }) },
    collectionId && { key: 'collectionId', label: `Collection: ${collectionName(collectionId)}`, onRemove: () => setFilters({ collectionId: '' }) },
    salesChannelId && { key: 'salesChannelId', label: `Channel: ${nameOf(channelRows, salesChannelId)}`, onRemove: () => setFilters({ salesChannelId: '' }) },
  ].filter(Boolean);

  return (
    <div className="stack">
      {canManageCatalog && (
        <PageActions>
          <LinkButton to="/catalog/products/new" variant="primary" icon="plus">New product</LinkButton>
        </PageActions>
      )}
      <SavedViewControls entity="products" current={pickFilters(filters, SAVED_KEYS)} isDefault={isDefault} onApply={applyView} />
      <FilterBar label="Product filters" active={active} onClearAll={reset}>
        <SearchInput label="Search" placeholder="Title, handle or SKU" value={q} onChange={(text) => setFilters({ q: text.slice(0, 100) }, { replace: true })} />
        <Select label="Status" value={status} onChange={(e) => setFilters({ status: e.target.value })} options={[{ value: '', label: 'Any status' }, ...PRODUCT_STATUS_OPTIONS]} />
        <Select
          label="Category"
          value={categoryId}
          onChange={(e) => setFilters({ categoryId: e.target.value })}
          options={[{ value: '', label: 'Any category' }, ...categoryRows.map((c) => ({ value: c.id, label: pathLabel(categoryRows, c) }))]}
        />
        <Select
          label="Collection"
          value={collectionId}
          onChange={(e) => setFilters({ collectionId: e.target.value })}
          options={[{ value: '', label: 'Any collection' }, ...collectionRows.map((c) => ({ value: c.id, label: c.title }))]}
        />
        <Select
          label="Sales channel"
          value={salesChannelId}
          onChange={(e) => setFilters({ salesChannelId: e.target.value })}
          options={[{ value: '', label: 'Any channel' }, ...channelRows.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </FilterBar>
      <DataTable
        caption="Products (shared by every store)"
        columns={[
          {
            id: 'title',
            header: 'Product',
            rowHeader: true,
            cell: (p) => (
              <div className="stack stack--tight">
                <Link to={`/catalog/products/${encodeURIComponent(p.id)}`}>{p.title}</Link>
                <p className="text-small text-muted text-mono">{p.handle}</p>
              </div>
            ),
          },
          { id: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} map={PRODUCT_STATUS} /> },
          { id: 'variants', header: 'Variants', align: 'end', cell: (p) => p.variantCount },
          { id: 'collection', header: 'Collection', cell: (p) => (p.collectionId ? collectionName(p.collectionId) : <span className="text-muted">None</span>) },
          { id: 'updated', header: 'Updated', cell: (p) => <DateText value={p.updatedAt} /> },
        ]}
        rows={products.data?.rows ?? []}
        getRowLabel={(p) => `product ${p.title}`}
        loading={products.isFetching}
        error={products.error}
        onRetry={() => products.refetch()}
        empty={
          <EmptyState
            title={active.length ? 'No products match these filters' : 'No products yet'}
            actions={active.length ? <Button onClick={reset}>Clear filters</Button> : canManageCatalog ? <LinkButton to="/catalog/products/new">New product</LinkButton> : null}
          >
            <p className="text-muted">{active.length ? 'Clear the filters to see every product.' : 'Products appear here in every status, drafts included.'}</p>
          </EmptyState>
        }
      />
      {products.data && products.data.total > 0 && (
        <Pagination label="Product pages" page={page} limit={LIMIT} total={products.data.total} onPageChange={(next) => setFilters({ page: String(next) })} />
      )}
    </div>
  );
}

/** /catalog/products: every product in every status (TASK-007, backend E04-T08). */
export function ProductsPage() {
  return <RequireStore>{(storeId) => <ProductList key={storeId} storeId={storeId} />}</RequireStore>;
}

export default ProductsPage;
