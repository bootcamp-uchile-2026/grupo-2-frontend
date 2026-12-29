import { useEffect, useState } from 'react';
import { getCategories } from '../../api/client';
import type { ApiCategory } from '../../api/client';

export function useCategories() {

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    async function load() {

      const items: ApiCategory[] = [];

      for (let page = 0; ; page++) {
        const result = await getCategories(
          { page, size: 100 },
          controller.signal,
        );

        items.push(...result.content);

        if (page + 1 >= result.totalPages) {
          break;
        }
      }

      if (!controller.signal.aborted) {
        setCategories(items);
      }
    }

    load().catch(() => {

      if (!controller.signal.aborted) {
        setError(true);
      }
    });

    return () => controller.abort();
  }, [attempt]);

  return {
    categories,
    categoryError: error,
    retryCategories: () => {

      setError(false);

      retry(attempt + 1);
    },
  };
}
