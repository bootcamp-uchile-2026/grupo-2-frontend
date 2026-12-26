import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ManagedProduct } from '../api/producer';

export type ProducerProductStatus = 'published' | 'draft' | 'archived';

/** Resumen local de un producto del productor para el listado «Mis productos». */
export type ProducerProductEntry = {
  id: number;
  producerId: number;
  name: string;
  description: string;
  categoryId: number;
  price: number;
  finalPrice: number;
  stock: number;
  status: ProducerProductStatus;
  imageUrl: string | null;
  tags: number[];
  co2Avoided: number;
  updatedAt: string;
};

type ProducerProducts = {
  products: ProducerProductEntry[];
  record: ( product: ManagedProduct, imageUrl?: string | null, status?: ProducerProductStatus, ) => void;
  remove: (producerId: number, id: number) => void;
};

const same = (entry: ProducerProductEntry, producerId: number, id: number) => entry.producerId === producerId && entry.id === id;

// Las URL blob: solo existen en la pestaña que las creó: no se guardan.
const storableUrl = (url: string | null | undefined) => url && !url.startsWith('blob:') ? url : null;

export const useProducerProducts = create<ProducerProducts>()(
  persist(
    (set) => ({
      products: [],
      record: (product, imageUrl, status) => set(({ products }) => {

          const previous = products.find((entry) => same(entry, product.producerId, product.id),
          );
          const nextStatus: ProducerProductStatus =
            status ??
            (product.isActive
              ? 'published'
              : previous?.status === 'archived'
                ? 'archived'
                : 'draft');
          const entry: ProducerProductEntry = {
            id: product.id,
            producerId: product.producerId,
            name: product.name,
            description: product.description,
            categoryId: product.categoryId,
            price: product.price,
            finalPrice: product.finalPrice,
            stock: product.stock,
            status: nextStatus,
            imageUrl:
              imageUrl === undefined
                ? (previous?.imageUrl ?? null)
                : storableUrl(imageUrl),
            tags: product.sustainabilityAttributeIds,
            co2Avoided: product.co2Avoided,
            updatedAt: new Date().toISOString(),
          };

          return {
            products: previous
              ? products.map((item) => (item === previous ? entry : item))
              : [...products, entry],
          };
        }),
      remove: (producerId, id) => set(({ products }) => ({
          products: products.filter((entry) => !same(entry, producerId, id)),
        })),
    }),
    { name: 'eco-producer-products' },
  ),
);
