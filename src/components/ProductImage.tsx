import { useEffect, useState } from 'react';
import { getProductImageUrl } from '../api/client';
import { findProductImage } from '../data/productImages';

export function ProductImage({ name, className = '', priority = false, source, category, productId, fileId, }: { name: string; className?: string; priority?: boolean; source?: string; category?: string; productId?: number; fileId?: string | null; }) {

  const [remote, setRemote] = useState<{ fileId: string; url: string }>();
  const [failedSources, setFailedSources] = useState<string[]>([]);

  useEffect(() => {

    if (!fileId || source) {
      return;
    }

    let active = true;

    getProductImageUrl(fileId)
      .then((url) => {

        if (active) {
          setRemote({ fileId, url });
        }
      })
      .catch(() => {
        // La foto local se mantiene si el archivo público no está disponible.
      });

    return () => {

      active = false;
    };
  }, [fileId, source]);

  const remoteUrl = remote?.fileId === fileId ? remote?.url : undefined;
  const preferredSource = source ?? remoteUrl;
  const image =
    preferredSource && !failedSources.includes(preferredSource)
      ? { src: preferredSource, alt: name }
      : findProductImage(name, category, productId);
  const illustrative = image && 'reference' in image;
  const src = image?.src;

  return (
    <div className={`placeholder product-photo ${className}`.trim()}>
      {src && !failedSources.includes(src) ? (
        <>
          <img
            src={src}
            alt={image?.alt}
            width={960}
            height={960}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFailedSources((failed) => [...failed, src])}
          />
          {illustrative && (
            <span className="product-photo-reference">Foto ilustrativa</span>
          )}
        </>
      ) : (
        <span className="product-photo-fallback">Imagen no disponible</span>
      )}
    </div>
  );
}
