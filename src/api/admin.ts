import { ApiError, getAllProducts, getCategories, request } from './client';
import type { Page } from './client';

export type Producer = {
  id: number;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  businessName: string;
  createdAt: string;
  isActive: boolean;
};

export const stages = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Recibido',
  PREPARING: 'En preparación',
  SHIPPED: 'Despachado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

type Status = keyof typeof stages;

export type Purchase = {
  id: number;
  customerId: number;
  createdAt: string;
  status: Status;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  subtotal: number;
  shippingCost: number;
  greenPointsRedeemed: number;
  shippingAddress: {
    recipientName: string;
    street: string;
    streetNumber: string;
    apartment?: string;
    commune: string;
    region: string;
  };
  items: {
    id: number;
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    isPrepared: boolean;
  }[];
};

/** Transporte exclusivo del panel. La API valida el JWT y los permisos en cada operación. */
async function authenticated<T>( path: string, signal?: AbortSignal, changes?: object, ) {

  const token = sessionStorage.getItem('eco-token');

  if (!token) {
    throw new ApiError('Inicia sesión nuevamente.', 401);
  }

  return request<T>(path, {
    signal,
    headers: { Authorization: 'Bearer ' + token },
    ...(changes ? { method: 'PATCH', body: JSON.stringify(changes) } : {}),
  });
}

/** Reúne las páginas para buscar y calcular totales de productores también inactivos. */
async function collect<T>(path: string, signal: AbortSignal) {

  const rows: T[] = [];
  let page = 0;

  while (true) {
    const result: Page<T> = await authenticated(
      path + '?size=50&page=' + page,
      signal,
    );

    rows.push(...result.content);

    page++;

    if (page >= result.totalPages || !result.content.length) {
      return rows;
    }
  }
}

export const producers = (signal: AbortSignal) => collect<Producer>('/producers/manage', signal);

export const orders = (signal: AbortSignal) => collect<Purchase>('/orders', signal);

export const products = (signal: AbortSignal) => getAllProducts({}, signal);

export async function summary(signal: AbortSignal) {

  const [people, counts] = await Promise.all([
    producers(signal),
    authenticated<{ confirmedOrders: number; preparingOrders: number }>(
      '/orders/statistics?period=month',
      signal,
    ),
  ]);

  return {
    ...counts,
    total: people.length,
    active: people.filter((p) => p.isActive).length,
  };
}

/** La categoría pertenece al producto. Solo se puede consultar desde el perfil. */
export async function catalog(signal: AbortSignal) {

  const [items, categories] = await Promise.all([
    products(signal),
    getCategories({ size: 100 }, signal),
  ]);

  return { items, categories: categories.content };
}

export const producer = (id: number, signal: AbortSignal) => authenticated<Producer>('/producers/' + id + '/manage', signal);

export const statistics = (id: number, signal: AbortSignal) => authenticated<{ activeProducts: number; pendingPreparationItems: number }>(
    '/producers/' + id + '/statistics',
    signal,
  );

export const purchase = (id: number, signal: AbortSignal) => authenticated<Purchase>('/orders/' + id, signal);

/** PATCH parcial sin credenciales ni datos de otros perfiles. */
export function editProducer( id: number, changes: Partial< Pick< Producer, 'firstName' | 'lastName' | 'email' | 'phone' | 'businessName' > >, ) {

  return authenticated<Producer>(
    '/producers/' + id + '/profile',
    undefined,
    changes,
  );
}

/** Suspensión reversible. El contrato no ofrece borrado de perfiles. */
export function setAccess(id: number, isActive: boolean) {

  return authenticated<Producer>('/producers/' + id + '/status', undefined, {
    isActive,
  });
}

export function changeStatus(id: number, status: Status) {

  return authenticated<Purchase>('/orders/' + id + '/status', undefined, {
    status,
  });
}

export function isReady(order: Purchase) {

  return (
    order.status === 'PREPARING' &&
    order.items?.length > 0 &&
    order.items.every((item) => item.isPrepared)
  );
}

export function nextStep(order: Purchase): [Status, string] | undefined {

  switch (order.status) {
    case 'PENDING':
      return ['CONFIRMED', 'Confirmar pedido'];
    case 'CONFIRMED':
      return ['PREPARING', 'Iniciar preparación'];
    case 'PREPARING':
      return isReady(order) ? ['SHIPPED', 'Registrar despacho'] : undefined;
    case 'SHIPPED':
      return ['DELIVERED', 'Registrar entrega'];
  }
}
