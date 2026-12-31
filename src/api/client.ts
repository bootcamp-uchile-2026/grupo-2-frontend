/**
 * Cliente REST de Buen Origen. Las operaciones comparten el transporte JSON y
 * conservan el código HTTP en ApiError para que la interfaz decida cómo mostrarlo.
 */
const API_URL = import.meta.env.VITE_API_URL ?? '/api';
/** Backend de catálogo y administración de productos (grupo-2-backend). */
export const PRODUCTS_API_URL =
  import.meta.env.VITE_PRODUCTS_API_URL ?? API_URL;

export type SortDirection = 'ASC' | 'DESC';

// Respuesta paginada del backend (page comienza en 0).
export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  sortBy: string;
  sortDirection: SortDirection;
};

export type PageQuery<SortField extends string = string> = {
  page?: number;
  size?: number;
  sortBy?: SortField;
  sortDirection?: SortDirection;
};

// ProductSummaryDto
export type ApiProduct = {
  id: number;
  name: string;
  producerId: number;
  producerName: string;
  isFeatured?: boolean;
  categoryId: number;
  price: number;
  offerPrice: number | null;
  finalPrice: number;
  discountPercentage: number;
  stock: number;
  available: boolean;
  co2Avoided: number;
  greenPoints: number;
  rating: number | null;
  reviewCount: number;
  attributes?: string[];
  primaryImageFileId: string | null;
};

export type ProductDetail = ApiProduct & {
  details?: {
    gender?: string | null;
    type?: string | null;
    size?: string | null;
    color?: string | null;
    material?: string | null;
  } | null;
  description?: string;
  imageFileIds?: string[];
};

/** GET /products/{id} devuelve las variantes y las fotos que omite el listado. */
export function getProduct(id: number, signal?: AbortSignal) {

  return request<ProductDetail>(
    '/products/' + id,
    { signal },
    PRODUCTS_API_URL,
  );
}

// CategoryDto
export type ApiCategory = {
  id: number;
  name: string;
  description: string | null;
};

export type ProductSortField =
  'id' | 'name' | 'price' | 'finalPrice' | 'stock' | 'co2Avoided' | 'createdAt';

export type ProductQuery = PageQuery<ProductSortField> & {
  search?: string;
  categoryId?: number;
  producerId?: number;
};

export type CategoryQuery = PageQuery<'id' | 'name' | 'description'>;

export type UserRole = 'ADMIN' | 'CUSTOMER' | 'PRODUCER';

// LoginWebResponseDto
export type LoginResponse = {
  user: {
    id: number;
    email: string;
    firstName: string;
    lastName: string | null;
    role: UserRole;
    customerId: number | null;
    producerId: number | null;
  };
};

/** Campos de CreateCustomerDto. La confirmación de contraseña se valida en el formulario. */
export type CreateCustomerInput = {
  email: string;
  password: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  privacyAccepted: boolean;
};

/** Campos del perfil devuelto por CustomerResponseDto que usa el cliente. */
export type CustomerResponse = {
  id: number;
  userId: number;
  firstName: string;
  lastName: string | null;
  email: string;
  greenPoints: number;
};

const connectionError =
  'No pudimos conectar con el servidor. Inténtalo nuevamente.';

/** Error HTTP de la API. El estado 0 indica un fallo de conexión. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {

    super(message);

    this.status = status;
  }
}

// NestJS responde { statusCode, message, error }, donde message puede ser un arreglo de validaciones.
function errorMessage(body: unknown, status: number) {

  const message = (body as { message?: unknown } | null)?.message;

  if (Array.isArray(message)) {
    return message.join('. ');
  }

  if (typeof message === 'string' && message) {
    return message;
  }

  return status >= 502 ? connectionError : 'Ocurrió un error inesperado.';
}

/** Envía una solicitud JSON y convierte los errores de NestJS en ApiError. */
export async function request<T>( path: string, init?: RequestInit, baseUrl = API_URL, ): Promise<T> {

  let response: Response;

  try {
    response = await fetch(baseUrl.replace(/\/+$/, '') + path, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        // FormData define su propio Content-Type con el boundary del multipart.
        ...(typeof init?.body === 'string'
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...init?.headers,
      },
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw cause;
    }

    throw new ApiError(connectionError, 0);
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/') && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('bo:expired'));
    }

    throw new ApiError(errorMessage(body, response.status), response.status);
  }

  return body as T;
}

function query(params: Record<string, string | number | undefined>) {

  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }

  return search.toString();
}

/** Las imágenes v4 y las antiguas comparten el proxy de la API en producción. */
export function publicImageUrl(url: string, base: string) {

  if (base.startsWith('/') && (url.startsWith('/public/') || url.startsWith('/files/'))) {
    return base.replace(/\/+$/, '') + url;
  }

  return new URL(url, base).href;
}

const productImageRequests = new Map<string, Promise<string>>();

/** GET /files/{fileId}. Resuelve la ruta pública usando el mismo backend del catálogo. */
export function getProductImageUrl(fileId: string) {

  const cached = productImageRequests.get(fileId);

  if (cached) {
    return cached;
  }

  const result = request<{ url: string }>(
    '/files/' + encodeURIComponent(fileId),
    { signal: AbortSignal.timeout(5000) },
    PRODUCTS_API_URL,
  )
    .then((file) => {

      if (typeof file?.url !== 'string' || !file.url.trim()) {
        throw new ApiError('La imagen no tiene una URL válida.', 0);
      }

      return publicImageUrl(file.url, PRODUCTS_API_URL);
    })
    .catch((error: unknown) => {

      productImageRequests.delete(fileId);

      throw error;
    });

  productImageRequests.set(fileId, result);

  return result;
}

/** GET /products. El catálogo pagina desde cero y admite filtros y orden del servidor. */
export function getProducts( { page = 0, size = 12, sortBy, sortDirection, search, categoryId, producerId, }: ProductQuery = {}, signal?: AbortSignal, ) {

  return request<Page<ApiProduct>>(
    '/products?' +
      query({
        page,
        size,
        sortBy,
        sortDirection,
        search: search?.trim(),
        categoryId,
        producerId,
      }),
    { signal },
    PRODUCTS_API_URL,
  );
}

/** Reúne las páginas del catálogo conservando el orden de la respuesta. */
export async function getAllProducts( params: ProductQuery, signal?: AbortSignal, ) {

  const request = { size: 100, ...params, page: 0 };
  const first = await getProducts(request, signal);
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => getProducts({ ...request, page: index + 1 }, signal),
    ),
  );

  return first.content.concat(remaining.flatMap(({ content }) => content));
}

/** GET /categories. Lista paginada de categorías del catálogo. */
export function getCategories( { page = 0, size = 20, sortBy, sortDirection }: CategoryQuery = {}, signal?: AbortSignal, ) {

  return request<Page<ApiCategory>>(
    '/categories?' + query({ page, size, sortBy, sortDirection }),
    { signal },
  );
}

/** GET /categories/{id}. Devuelve una categoría o un error HTTP. */
export function getCategory(id: number, signal?: AbortSignal) {

  return request<ApiCategory>('/categories/' + id, { signal });
}

/** POST /auth/login/web. El navegador recibe la cookie HttpOnly y el JSON contiene solo el perfil. */
export async function login(email: string, password: string) {

  try {
    return await request<LoginResponse>('/auth/login/web', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
  } catch (cause) {
    // 400 (formato inválido) y 401 (credenciales o cuenta desactivada) se muestran con un mismo mensaje.
    if (cause instanceof ApiError && (cause.status === 400 || cause.status === 401)) {
      throw new ApiError(
        'El correo o la contraseña son incorrectos. Inténtalo nuevamente.',
        cause.status,
      );
    }

    throw cause;
  }
}

/** POST /customers. El 201 devuelve el perfil. El JWT se obtiene con login. */
export function createCustomer(input: CreateCustomerInput) {

  return request<CustomerResponse>('/customers', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      email: input.email.trim().toLowerCase(),
      firstName: input.firstName.trim(),
    }),
  });
}

/** GET /customers/{id}. Consulta los puntos del cliente con la cookie de sesión. */
export async function getCustomerGreenPoints(customerId: number) {

  const customer = await request<{ greenPoints: number }>(
    '/customers/' + customerId,
    {
      signal: AbortSignal.timeout(5000),
    },
  );

  return customer?.greenPoints;
}

/** Autentica con la credencial de Google Identity Services. */
export function googleLogin(idToken: string, privacyAccepted: boolean) {

  return request<LoginResponse>('/auth/google/web', {
    method: 'POST',
    redirect: 'error',
    body: JSON.stringify({ idToken, privacyAccepted }),
  });
}

/** Revoca la sesión y permite al servidor eliminar su cookie HttpOnly. */
export function logoutWeb() {

  return request<void>('/auth/logout', { method: 'POST' });
}

/** Solicita el enlace sin revelar si la cuenta existe. */
export function forgotPassword(email: string) {

  return request<void>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
}

/** Consume el token de un solo uso recibido por correo. */
export function resetPassword(token: string, newPassword: string) {

  return request<void>('/auth/reset-password', {
    method: 'POST',
    redirect: 'error',
    body: JSON.stringify({ token, newPassword }),
  });
}

/** Cambia la contraseña del cliente autenticado. La API revoca sus sesiones. */
export function changeCustomerPassword( id: number, currentPassword: string, newPassword: string, ) {

  return request<void>('/customers/' + id + '/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
