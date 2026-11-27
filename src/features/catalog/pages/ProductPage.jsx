import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, LinkButton, LoadingState, StatusBadge, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore, useCurrentStore, useStoreSummaries } from '@features/storeconfig';
import { ProductForm } from '../components/ProductForm.jsx';
import { VariantsCard } from '../components/VariantsCard.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useCreateProduct, useDeleteProduct, useProduct, useUpdateProduct } from '../hooks/useCatalog.js';
import { describeFailure, PRODUCT_STATUS, STALL_READ_ONLY } from '../utils/catalog-copy.js';
import { Ownership } from '../utils/ownership.js';

const NO_IDS = [];

/**
 * Who owns the product (backend E04-T12). Another store is named only when the caller belongs to it; its summary is
 * not readable otherwise, so its ID stands in.
 */
function OwnershipBadge({ ownership, ownerStoreId }) {
  const { stores } = useCurrentStore();
  const member = ownership === Ownership.OTHER_STORE && stores.some((s) => s.storeId === ownerStoreId);
  const summaries = useStoreSummaries(member ? [ownerStoreId] : NO_IDS);
  if (ownership === Ownership.SHARED) return <Badge>Shared</Badge>;
  if (ownership === Ownership.THIS_STORE) return <Badge tone="info">Owned by this store</Badge>;
  return <Badge tone="warning">Owned by {member ? summaries.get(ownerStoreId).label : ownerStoreId}</Badge>;
}

const OWNED_ELSEWHERE_NOTE = 'This product belongs to another store. Only that store can change it, its variants, their prices and their stock.';

const productPath = (id) => `/catalog/products/${encodeURIComponent(id)}`;

function NewProduct({ storeId }) {
  const { canManageCatalog, canManageSharedCatalog } = useCatalogAccess();
  const { kindPending } = useCurrentStore();
  const create = useCreateProduct(storeId);
  const navigate = useNavigate();
  const open = useCallback((saved) => navigate(productPath(saved.id), { replace: true }), [navigate]);
  if (!canManageCatalog) return <AccessDeniedPage />;
  // The ownership choice starts from the store kind (TASK-026), so wait for it rather than reset a started form.
  if (kindPending) return <LoadingState label="Loading…" />;
  return <ProductForm storeId={storeId} product={null} canManage mutation={create} onSaved={open} ownedOnly={!canManageSharedCatalog} />;
}

function ExistingProduct({ storeId, productId }) {
  const product = useProduct(storeId, productId);
  const { canManageCatalog, canManageInventory, canManagePrices, ownership, ownedElsewhere, stallShared } = useCatalogAccess(product.data);
  const update = useUpdateProduct(storeId);
  const remove = useDeleteProduct(storeId);
  const [confirming, setConfirming] = useState(false);
  const { notify } = useNotify();
  const navigate = useNavigate();
  usePageTitle(product.data?.title);

  if (product.isPending) return <LoadingState label="Loading the product…" />;
  if (product.error?.kind === 'forbidden') return <AccessDeniedPage />;
  if (product.error?.kind === 'not-found') {
    return (
      <EmptyState title="Product not found" actions={<LinkButton to="/catalog/products">Back to products</LinkButton>}>
        <p className="text-muted">It may have been deleted.</p>
      </EmptyState>
    );
  }
  if (product.error) return <ErrorState error={product.error} onRetry={() => product.refetch()} />;
  const data = product.data;

  return (
    <div className="stack">
      <PageActions>
        <OwnershipBadge ownership={ownership} ownerStoreId={data.ownerStoreId} />
        <StatusBadge status={data.status} map={PRODUCT_STATUS} />
        {canManageCatalog && <Button variant="danger" icon="delete-outline" onClick={() => setConfirming(true)}>Delete product</Button>}
      </PageActions>
      <ProductForm storeId={storeId} product={data} canManage={canManageCatalog} mutation={update} readOnlyNote={ownedElsewhere ? OWNED_ELSEWHERE_NOTE : stallShared ? STALL_READ_ONLY.product : undefined} />
      <VariantsCard
        storeId={storeId}
        product={data}
        canManage={canManageCatalog}
        canManageInventory={canManageInventory}
        canManagePrices={canManagePrices}
        ownedElsewhere={ownedElsewhere}
        stallShared={stallShared}
      />
      <ConfirmDialog
        open={confirming}
        title={`Delete ${data.title}?`}
        confirmLabel="Delete product"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(
            { productId: data.id },
            {
              onSuccess: () => {
                notify({ tone: 'success', title: 'Product deleted', body: data.title });
                navigate('/catalog/products', { replace: true });
              },
              onError: (error) => {
                notify({ tone: 'danger', title: 'Product not deleted', body: describeFailure(error) });
                setConfirming(false);
              },
            },
          )
        }
      >
        The product and its variants leave every store's catalog. Past orders keep their own copy. A product whose variants have active reservations cannot be deleted.
      </ConfirmDialog>
    </div>
  );
}

/** /catalog/products/new and /catalog/products/:id (TASK-007, backend E04-T08). */
export function ProductPage() {
  const { id } = useParams();
  return <RequireStore>{(storeId) => (id ? <ExistingProduct key={`${storeId}:${id}`} storeId={storeId} productId={id} /> : <NewProduct key={storeId} storeId={storeId} />)}</RequireStore>;
}

export default ProductPage;
