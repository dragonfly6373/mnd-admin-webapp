import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createQueryKeys } from '@common/query/query-keys.js';

export const imageKeys = createQueryKeys('protected-image');

/** Shows bytes from an object URL that lives exactly as long as the element (set in an effect, revoked in its cleanup). */
function BlobImage({ blob, alt, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={ref} className={className} alt={alt} />;
}

/**
 * An image the backend serves only to a signed-in caller (the bearer token cannot go in an `<img src>`): it is fetched through
 * the shared client as bytes and shown from an object URL, which is revoked when the image or the component goes away.
 * `path` is an API path such as `/system/local-market/stall-photos/{id}/800`. The bytes are kept for a short while only
 * (`gcTime`), and a failure shows `fallback` (the text, so nothing is silently blank).
 */
export function ProtectedImage({ path, alt, className, fallback = 'Image not available' }) {
  const client = useApiClient();
  const image = useQuery({
    queryKey: imageKeys.detail({ path }),
    queryFn: async ({ signal }) => (await client.get(path, { binary: true, signal })).data,
    staleTime: 60_000,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (image.isError) return <span className="text-small text-muted">{fallback}</span>;
  if (!image.data) return <span className="text-small text-muted" role="status">Loading image…</span>;
  return <BlobImage blob={image.data} alt={alt} className={className} />;
}
