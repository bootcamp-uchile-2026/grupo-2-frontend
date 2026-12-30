import { useEffect, useState } from 'react';
import { PRODUCTS_API_URL, request } from './client';

const pending = new Map<number, Promise<string[]>>();

export function loadTags(id: number) {

  const existing = pending.get(id);

  if (existing) {
    return existing;
  }

  const result = request<{ sustainabilityAttributes: { name: string }[] }>(
    '/products/' + id + '/green-footprint',
    { signal: AbortSignal.timeout(6000) },
    PRODUCTS_API_URL,
  )
    .then((data) => data.sustainabilityAttributes.map((attribute) => attribute.name),
    )
    .finally(() => pending.delete(id));

  pending.set(id, result);

  return result;
}

export function useProductTags(id?: number, declared?: string[]) {

  const [result, setResult] = useState<{ id: number; tags: string[] }>();

  useEffect(() => {

    if (!id || declared) {
      return;
    }

    let active = true;

    loadTags(id)
      .then((tags) => {

        if (active) {
          setResult({ id, tags });
        }
      })
      .catch(() => {
        // La ficha sigue disponible si falla la huella.
      });

    return () => {

      active = false;
    };
  }, [id, declared]);

  return declared ?? (result && result.id === id ? result.tags : []);
}
