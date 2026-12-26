
/**
 * Cliente REST de Buen Origen.
 */

const API_URL = import.meta.env.VITE_API_URL ?? '/api';

const PRODUCTS_API_URL =
  import.meta.env.VITE_PRODUCTS_API_URL ??
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD
    ? '/api'
    : 'http://159.112.150.143:3004');

export type SortDirection = 'ASC' | 'DESC';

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

export type ApiProduct = {
  id: number;
  name: string;
  producerId: number;
  producerName: string;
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

export type ApiCategory = {
  id: number;
  name: string;
  description: string | null;
};

export type ProductSortField =
  | 'id'
  | 'name'
  | 'price'
  | 'finalPrice'
  | 'stock'
  | 'co2Avoided'
  | 'createdAt';

export type ProductQuery = PageQuery<ProductSortField> & {
  search?: string;
  categoryId?: number;
  producerId?: number;
};

export type CategoryQuery = PageQuery<
  'id' | 'name' | 'description'
>;

export type UserRole = 'ADMIN' | 'CUSTOMER' | 'PRODUCER';

export type LoginResponse = {
  access_token: string;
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

export type CreateCustomerInput = {
  email: string;
  password: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  privacyAccepted: boolean;
};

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

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function errorMessage(body: unknown, status: number) {
  const message =
    (body as { message?: unknown } | null)?.message;

  if (Array.isArray(message)) {
    return message.join('. ');
  }

  if (typeof message === 'string' && message) {
    return message;
  }

  return status >= 502
    ? connectionError
    : 'Ocurrió un error inesperado.';
}

async function request<T>(
  path: string,
  init?: RequestInit,
  baseUrl = API_URL,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(
      baseUrl.replace(/\/+$/, '') + path,
      {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init?.body
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...init?.headers,
        },
      },
    );
  } catch (cause) {
    if (
      cause instanceof DOMException &&
      cause.name === 'AbortError'
    ) {
      throw cause;
    }

    throw new ApiError(connectionError, 0);
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      errorMessage(body, response.status),
      response.status,
    );
  }

  return body as T;
}

function query(
  params: Record<string, string | number | undefined>,
) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }

  return search.toString();
}

const productImageRequests =
  new Map<string, Promise<string>>();

export function getProductImageUrl(fileId: string) {
  const cached = productImageRequests.get(fileId);

  if (cached) return cached;

  const result = request<{ url: string }>(
    '/files/' + encodeURIComponent(fileId),
    { signal: AbortSignal.timeout(5000) },
    PRODUCTS_API_URL,
  )
    .then((file) => {
      if (
        typeof file?.url !== 'string' ||
        !file.url.trim()
      ) {
        throw new ApiError(
          'La imagen no tiene una URL válida.',
          0,
        );
      }

      if (
        PRODUCTS_API_URL.startsWith('/') &&
        file.url.startsWith('/public/')
      ) {
        return (
          PRODUCTS_API_URL.replace(/\/+$/, '') +
          file.url
        );
      }

      return new URL(file.url, PRODUCTS_API_URL).href;
    })
    .catch((error: unknown) => {
      productImageRequests.delete(fileId);
      throw error;
    });

  productImageRequests.set(fileId, result);

  return result;
}

export function getProducts(
  {
    page = 0,
    size = 12,
    sortBy,
    sortDirection,
    search,
    categoryId,
    producerId,
  }: ProductQuery = {},
  signal?: AbortSignal,
) {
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

export async function getAllProducts(
  params: ProductQuery,
  signal?: AbortSignal,
) {
  const requestParams = {
    size: 100,
    ...params,
    page: 0,
  };

  const first = await getProducts(requestParams, signal);

  const remaining = await Promise.all(
    Array.from(
      {
        length: Math.max(0, first.totalPages - 1),
      },
      (_, index) =>
        getProducts(
          {
            ...requestParams,
            page: index + 1,
          },
          signal,
        ),
    ),
  );

  return first.content.concat(
    remaining.flatMap(({ content }) => content),
  );
}

export function getCategories(
  {
    page = 0,
    size = 20,
    sortBy,
    sortDirection,
  }: CategoryQuery = {},
  signal?: AbortSignal,
) {
  return request<Page<ApiCategory>>(
    '/categories?' +
      query({
        page,
        size,
        sortBy,
        sortDirection,
      }),
    { signal },
  );
}

export function getCategory(
  id: number,
  signal?: AbortSignal,
) {
  return request<ApiCategory>(
    '/categories/' + id,
    { signal },
  );
}

export async function login(
  email: string,
  password: string,
) {
  try {
    return await request<LoginResponse>(
      '/auth/login',
      {
        method: 'POST',
        cache: 'no-store',
        redirect: 'error',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      },
    );
  } catch (cause) {
    if (
      cause instanceof ApiError &&
      (cause.status === 400 || cause.status === 401)
    ) {
      throw new ApiError(
        'El correo o la contraseña son incorrectos. Inténtalo nuevamente.',
        cause.status,
      );
    }

    throw cause;
  }
}

export function createCustomer(
  input: CreateCustomerInput,
) {
  return request<CustomerResponse>(
    '/customers',
    {
      method: 'POST',
      body: JSON.stringify({
        ...input,
        email: input.email.trim().toLowerCase(),
        firstName: input.firstName.trim(),
      }),
    },
  );
}

export async function getCustomerGreenPoints(
  customerId: number,
  accessToken: string,
) {
  const customer = await request<{
    greenPoints: number;
  }>(
    '/customers/' + customerId,
    {
      headers: {
        Authorization: 'Bearer ' + accessToken,
      },
      signal: AbortSignal.timeout(5000),
    },
  );

  return customer?.greenPoints;
}

// ==========================================
// GESTIÓN DE PRODUCTOS DEL PRODUCTOR
// ==========================================

export type ManagedProduct = ApiProduct & {
  description: string;
  categoryName: string;
  imageFileIds: string[];
  details: Record<
    string,
    string | number | null
  > | null;
  isActive: boolean;
  configuredOfferPrice: number | null;
  offerStartAt: string | null;
  offerEndAt: string | null;
  sustainabilityAttributeIds: number[];
  images: {
    id: number;
    productId: number;
    fileId: string;
    displayOrder: number;
    isPrimary: boolean;
  }[];
};

export type UpdateProductInput = {
  name: string;
  description: string;
  price: number;
  stock: number;
  co2Avoided: number;
  sustainabilityAttributeIds: number[];
  details?: Record<
    string,
    string | number | null
  >;
  isActive?: boolean;
};

/**
 * GET /producers/:producerId/products/:productId
 * Consulta los datos de un producto para editarlo.
 */
export async function getManagedProduct(
  producerId: number,
  productId: number,
  signal?: AbortSignal,
) {
  const token = sessionStorage.getItem('eco-token');

  if (!token) {
    throw new ApiError(
      'Tu sesión expiró. Inicia sesión nuevamente.',
      401,
    );
  }

  return request<ManagedProduct>(
    `/producers/${producerId}/products/${productId}`,
    {
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    PRODUCTS_API_URL,
  );
}

/**
 * PATCH /producers/:producerId/products/:productId
 * Guarda los cambios de un producto.
 */
export async function updateManagedProduct(
  producerId: number,
  productId: number,
  input: UpdateProductInput,
) {
  const token = sessionStorage.getItem('eco-token');

  if (!token) {
    throw new ApiError(
      'Tu sesión expiró. Inicia sesión nuevamente.',
      401,
    );
  }

  return request<ManagedProduct>(
    `/producers/${producerId}/products/${productId}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    },
    PRODUCTS_API_URL,
  );
}
