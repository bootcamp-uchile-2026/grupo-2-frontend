import { getAllProducts, PRODUCTS_API_URL, request } from './client';
import type { ApiProduct, Page } from './client';

export type PublicProducer = {
  id: number;
  businessName: string;
  firstName?: string | null;
  lastName?: string | null;
  categoryId?: number | null;
  categoryName?: string | null;
  shortDescription?: string | null;
  videoDescription?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  sustainabilityAttributes?: { name: string }[];
  description: string | null;
  location: string | null;
  logoFileId: string | null;
  bannerFileId?: string | null;
};

/** El directorio público no incluye categorías. La más frecuente identifica la portada y todas permiten filtrar. */
export function groupProducers( producers: PublicProducer[], products: ApiProduct[], ) {

  const groups = new Map<number, ApiProduct[]>();

  for (const product of products) {
    const group = groups.get(product.producerId) ?? [];

    group.push(product);

    groups.set(product.producerId, group);
  }

  return producers
    .map((producer) => {

      const items = groups.get(producer.id) ?? [];
      const counts = new Map<number, number>();

      for (const item of items) {
        counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
      }

      const categories = [...counts.keys()].sort(
        (a, b) => counts.get(b)! - counts.get(a)! || a - b,
      );

      if (producer.categoryId && !categories.includes(producer.categoryId)) {
        categories.push(producer.categoryId);
      }

      return {
        ...producer,
        products: items,
        categories,
        category: producer.categoryId ?? categories[0] ?? 0,
      };
    })
    .sort((a, b) => (a.category || Infinity) - (b.category || Infinity));
}

export type ProducerProfile = ReturnType<typeof groupProducers>[number];

/** GET /producers pagina desde cero. En el detalle solo solicitamos los productos del negocio elegido. */
export async function loadProducers( id: number | undefined, signal: AbortSignal, ) {

  async function directory() {

    if (id !== undefined) {
      return [
        await request<PublicProducer>(
          '/producers/' + id,
          { signal },
          PRODUCTS_API_URL,
        ),
      ];
    }

    const producers: PublicProducer[] = [];
    let page = 0;

    do {
      const result = await request<Page<PublicProducer>>(
        '/producers?size=100&page=' + page,
        { signal },
        PRODUCTS_API_URL,
      );

      producers.push(...result.content);

      page++;

      if (page >= result.totalPages) {
        break;
      }
    } while (!signal.aborted);

    return producers;
  }

  const [producers, products] = await Promise.all([
    directory(),
    getAllProducts({ producerId: id }, signal),
  ]);

  return groupProducers(producers, products);
}
