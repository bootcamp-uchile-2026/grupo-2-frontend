import { categorySlug } from './categories';
import type { ProductDetail } from '../api/client';
import { variantOptions } from './products';

export const sorts = {
  featured: 'Productos destacados',
  asc: 'Precio menor a mayor',
  desc: 'Precio mayor a menor',
  new: 'Productos más recientes',
};

export type Filters = {
  type: string;
  available: boolean;
  offers: boolean;
  attributes: string[];
  maxPrice: number;
  sort: keyof typeof sorts;
  gender: string;
  size: string;
  colors: string[];
  material: string;
};

export const defaultFilters: Filters = {
  type: '',
  available: false,
  offers: false,
  attributes: [],
  maxPrice: 80000,
  sort: 'featured',
  gender: '',
  size: '',
  colors: [],
  material: '',
};

function normalize(value: string) {

  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function matchesVariants(entry: ProductDetail, filters: Filters) {

  const product = entry.details;

  return (
    (!filters.type || categorySlug(product?.type ?? '') === filters.type) &&
    (!filters.gender ||
      normalize(product?.gender ?? '') === normalize(filters.gender)) &&
    (!filters.size ||
      variantOptions(product?.size ?? '').some(
        (size) => normalize(size) === normalize(filters.size),
      )) &&
    (!filters.colors.length ||
      filters.colors.some((color) => variantOptions(product?.color ?? '').some(
          (option) => normalize(option) === normalize(color),
        ),
      )) &&
    (!filters.material ||
      normalize(product?.material ?? '').includes(normalize(filters.material)))
  );
}

export function filterOptions(products: ProductDetail[], type: string) {

  const matching = products.filter(
    (p) => !type || categorySlug(p.details?.type ?? '') === type,
  );

  function options(key: 'gender' | 'size' | 'color' | 'material') {

    const values = matching.flatMap((p) => variantOptions(p.details?.[key] ?? ''),
    );

    return [
      ...new Map(values.map((value) => [normalize(value), value])).values(),
    ];
  }

  return {
    gender: options('gender'),
    size: options('size'),
    colors: options('color'),
    material: options('material'),
  };
}

export function productTypesFor(products: ProductDetail[]) {

  const types = new Map<string, string>();

  for (const { details } of products) {
    if (details?.type) {
      types.set(categorySlug(details.type), details.type);
    }
  }

  return types;
}
