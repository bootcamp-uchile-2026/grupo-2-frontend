import type { ApiProduct, Page } from './client';
/**
 * Administración de productos del portal de productores. Sigue el contrato de
 * grupo-2-backend (`/producers/{producerId}/products`, rol PRODUCER) y envía el JWT de la sesión.
 * Usa el mismo backend que la autenticación, porque el JWT lo emite ese backend en `POST /auth/login`.
 */
import { ApiError, getProductImageUrl, request } from './client';

// ProductImageDto
export type ProductImage = {
  id: number;
  productId: number;
  fileId: string;
  displayOrder: number;
  isPrimary: boolean;
};

// ProductSpecializedDetailsDto (campos que usa el formulario). Cada categoría admite solo algunos.
export type ProductDetails = {
  ingredients?: string | null;
  material?: string | null;
  composition?: string | null;
  size?: string | null;
  color?: string | null;
};

// ManagedProductDto
export type ManagedProduct = {
  id: number;
  name: string;
  producerId: number;
  producerName: string;
  categoryId: number;
  categoryName: string;
  description: string;
  price: number;
  offerPrice: number | null;
  configuredOfferPrice: number | null;
  offerStartAt: string | null;
  offerEndAt: string | null;
  finalPrice: number;
  discountPercentage: number;
  stock: number;
  available: boolean;
  isActive: boolean;
  co2Avoided: number;
  greenPoints: number;
  primaryImageFileId: string | null;
  imageFileIds: string[];
  images: ProductImage[];
  sustainabilityAttributeIds: number[];
  details: ProductDetails | null;
};

// CreateProductDto
export type CreateProductInput = {
  categoryId: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  co2Avoided: number;
  isActive: boolean;
  sustainabilityAttributeIds: number[];
  details?: ProductDetails;
};

// UpdateProductDto. Una oferta exige precio, inicio y término; se elimina enviando los tres en null.
export type UpdateProductInput = Partial<
  Omit<CreateProductInput, 'categoryId'>
> & {
  offerPrice?: number | null;
  offerStartAt?: string | null;
  offerEndAt?: string | null;
};

/** Tamaño máximo aceptado por POST .../images (5 MiB). */
export const maxImageBytes = 5 * 1024 * 1024;

export const acceptedImageTypes = ['image/jpeg', 'image/png'];

function authHeaders(): Record<string, string> {

  const token = sessionStorage.getItem('eco-token');

  if (!token) {
    throw new ApiError('Tu sesión expiró. Vuelve a ingresar.', 401);
  }

  return { Authorization: 'Bearer ' + token };
}

function productPath(producerId: number, productId?: number) {

  return (
    '/producers/' +
    producerId +
    '/products' +
    (productId === undefined ? '' : '/' + productId)
  );
}

/** Traduce los rechazos de autorización a mensajes para el productor. */
async function producerRequest<T>(path: string, init: RequestInit = {}) {

  try {
    return await request<T>(path, {
      cache: 'no-store',
      ...init,
      headers: { ...authHeaders(), ...init.headers },
    });
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 401) {
      throw new ApiError(
        'Tu sesión expiró. Vuelve a ingresar con tu cuenta de productor.',
        401,
      );
    }

    if (cause instanceof ApiError && cause.status === 403) {
      throw new ApiError(
        'Tu cuenta no tiene permiso para administrar los productos de esta tienda.',
        403,
      );
    }

    if (cause instanceof ApiError && cause.status === 413) {
      throw new ApiError('La imagen supera el tamaño máximo de 5 MB.', 413);
    }

    throw cause;
  }
}

export type InventoryItem = Omit<
  ApiProduct,
  'rating' | 'reviewCount' | 'greenPoints'
> & { isActive: boolean };

/** GET /producers/{producerId}/products/manage incluye borradores que no aparecen en el catálogo público. */
export async function getInventory(producerId: number, signal?: AbortSignal) {

  const items = await pages<InventoryItem>(
    productPath(producerId) + '/manage',
    signal,
  );

  if (items.some((item) => item.producerId !== producerId)) {
    throw new Error('Inventario de otra tienda');
  }

  return items;
}

/** Evita mostrar una lista vacía cuando la respuesta es incompleta. */
async function pages<T>(path: string, signal?: AbortSignal) {

  const items: T[] = [];

  for (let page = 0; ; page++) {
    const result = await producerRequest<Page<T>>(
      path + '?size=50&page=' + page,
      { signal },
    );

    if (!Array.isArray(result?.content) || !Number.isInteger(result.totalElements) || !Number.isInteger(result.totalPages) || result.page !== page || (!result.content.length && result.totalElements > 0)) {
      throw new ApiError(
        'Respuesta incompleta del servidor. Vuelve a intentarlo.',
        502,
      );
    }

    items.push(...result.content);

    if (page + 1 >= result.totalPages) {
      if (items.length !== result.totalElements) {
        throw new ApiError(
          'El listado cambió durante la consulta. Reintenta la carga.',
          502,
        );
      }

      return items;
    }
  }
}

/** GET /producers/{producerId}/products/{productId}. Producto con estado, oferta e imágenes. */
export function getManagedProduct( producerId: number, productId: number, signal?: AbortSignal, ) {

  return producerRequest<ManagedProduct>(productPath(producerId, productId), {
    signal,
  });
}

/** POST /producers/{producerId}/products. El backend no recibe la oferta al crear. */
export function createProduct(producerId: number, input: CreateProductInput) {

  return producerRequest<ManagedProduct>(productPath(producerId), {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** PATCH /producers/{producerId}/products/{productId}. Actualiza datos, oferta o estado. */
export function updateProduct( producerId: number, productId: number, input: UpdateProductInput, ) {

  return producerRequest<ManagedProduct>(productPath(producerId, productId), {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

/** POST .../images. Sube una imagen JPG o PNG como multipart/form-data (campo `file`). */
export function uploadProductImage( producerId: number, productId: number, file: File, ) {

  const body = new FormData();

  body.append('file', file);

  return producerRequest<ProductImage>(
    productPath(producerId, productId) + '/images',
    { method: 'POST', body },
  );
}

/** PATCH .../images/{imageId}/primary. Marca la imagen que se muestra primero en la tienda. */
export function setPrimaryProductImage( producerId: number, productId: number, imageId: number, ) {

  return producerRequest<ProductImage>(
    productPath(producerId, productId) + '/images/' + imageId + '/primary',
    { method: 'PATCH' },
  );
}

/** DELETE .../images/{imageId}. Responde 204 sin cuerpo. */
export function deleteProductImage( producerId: number, productId: number, imageId: number, ) {

  return producerRequest<null>(
    productPath(producerId, productId) + '/images/' + imageId,
    { method: 'DELETE' },
  );
}

/** GET /files/{fileId}. Resuelve la URL pública (`/public/...`) de una imagen ya subida. */
export function getFileUrl(fileId: string) {

  return getProductImageUrl(fileId);
}

export type ShopProfile = {
  id: number;
  firstName: string;
  lastName: string | null;
  phone: string | null;
  email: string;
  businessName: string;
  location: string | null;
  description: string | null;
  websiteUrl: string | null;
};

export type ShopOrder = {
  id: number;
  status: string;
  subtotal: number;
  createdAt: string;
  totalProducts: number;
  preparedProducts: number;
};

export type ShopDetail = ShopOrder & {
  items: {
    id: number;
    productName: string;
    quantity: number;
    isPrepared: boolean;
  }[];
};

type ShopStats = {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  outOfStockProducts: number;
  netSales: number;
  netUnitsSold: number;
  pendingPreparationItems: number;
  co2Avoided: number;
};

/** Perfil personal y comercial del productor autenticado. */
export function getProfile(id: number, signal: AbortSignal) {

  return producerRequest<ShopProfile>('/producers/' + id + '/profile', {
    signal,
  });
}

export function saveProfile( id: number, changes: Partial<Omit<ShopProfile, 'id' | 'email'>>, ) {

  return producerRequest<ShopProfile>('/producers/' + id + '/profile', {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
}

/** Indicadores mensuales calculados por el backend. */
export function getStatistics(id: number, signal: AbortSignal) {

  return producerRequest<ShopStats>(
    '/producers/' + id + '/statistics?period=month',
    { signal },
  );
}

/** Pedidos y líneas correspondientes únicamente a esta tienda. */
export function getOrders(id: number, signal: AbortSignal) {

  return pages<ShopOrder>('/producers/' + id + '/orders', signal);
}

export function getOrder(id: number, orderId: number, signal: AbortSignal) {

  return producerRequest<ShopDetail>(
    '/producers/' + id + '/orders/' + orderId,
    { signal },
  );
}

export function prepareItem(id: number, orderId: number, itemId: number) {

  return producerRequest<ShopDetail>(
    '/producers/' + id + '/orders/' + orderId + '/items/' + itemId + '/prepare',
    { method: 'PATCH' },
  );
}
