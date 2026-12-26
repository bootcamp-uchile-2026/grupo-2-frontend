/**
 * Administración de productos del portal de productores. Sigue el contrato de
 * grupo-2-backend (`/producers/{producerId}/products`, rol PRODUCER) y envía el JWT de la sesión.
 * Usa el mismo backend que el catálogo, porque el JWT lo emite ese backend en `POST /auth/login`.
 */
import { ApiError, PRODUCTS_API_URL, getProductImageUrl, request } from './client';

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

  return token ? { Authorization: 'Bearer ' + token } : {};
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
    return await request<T>(
      path,
      { ...init, headers: { ...authHeaders(), ...init.headers } },
      PRODUCTS_API_URL,
    );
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
