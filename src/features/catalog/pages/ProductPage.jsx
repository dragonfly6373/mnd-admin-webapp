import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageActions, usePageTitle } from '@common/components/layout/PageChrome.jsx';
import { Button, ConfirmDialog, EmptyState, ErrorState, LinkButton, LoadingState, StatusBadge, useNotify } from '@common/components/ui';
import { AccessDeniedPage } from '@features/iam';
import { RequireStore } from '@features/storeconfig';
import { ProductForm } from '../components/ProductForm.jsx';
import { VariantsCard } from '../components/VariantsCard.jsx';
import { useCatalogAccess } from '../hooks/useCatalogAccess.js';
import { useCreateProduct, useDeleteProduct, useProduct, useUpdateProduct } from '../hooks/useCatalog.js';
import { describeFailure, PRODUCT_STATUS } from '../utils/catalog-copy.js';

const productPath = (id) => `/catalog/products/${encodeURIComponent(id)}`;

function NewProduct({ storeId }) {
  const { canManageCatalog } = useCatalogAccess();
  const create = useCreateProduct(storeId);
  const navigate = useNavigate();
  const open = useCallback((saved) => navigate(productPath(saved.id), { replace: true }), [navigate]);
  if (!canManageCatalog) return <AccessDeniedPage />;
  return <ProductForm storeId={storeId} product={null} canManage mutation={create} onSaved={open} />;
}

function ExistingProduct({ storeId, productId }) {
  const { canManageCatalog, canManageInventory, canManagePrices } = useCatalogAccess();
  const product = useProduct(storeId, productId);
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
        <StatusBadge status={data.status} map={PRODUCT_STATUS} />
        {canManageCatalog && <Button variant="danger" icon="delete-outline" onClick={() => setConfirming(true)}>Delete product</Button>}
      </PageActions>
      <ProductForm storeId={storeId} product={data} canManage={canManageCatalog} mutation={update} />
      <VariantsCard storeId={storeId} product={data} canManage={canManageCatalog} canManageInventory={canManageInventory} canManagePrices={canManagePrices} />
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
