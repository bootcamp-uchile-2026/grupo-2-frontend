import { createContext, useContext } from 'react';
import type { CartItem } from './cart';
import type { CreateCustomerInput, CustomerResponse } from '../api/client';

export type Profile = {
  id: string;
  name: string;
  lastName: string;
  email: string;
  phone: string;
  rut: string;
  address: string;
  points: number;
  provider?: string;
  // Datos entregados por POST /auth/login/web; los usarán carrito, favoritos y pedidos.
  role?: 'ADMIN' | 'CUSTOMER' | 'PRODUCER';
  customerId?: number | null;
  producerId?: number | null;
};

export type AccountRecord = Profile & { passwordHash?: string; salt?: string };

export type Order = {
  id: string;
  owner: string | null;
  date: string;
  items: CartItem[];
  total: number;
  points: number;
  payment: string;
  redeemedPoints?: number;
  address: string;
  delivery: string;
  status: string;
  contact: { name: string; email: string };
};

export function readStored<T>(key: string, fallback: T): T {

  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

/** Destino tras iniciar sesión: la misma pantalla de acceso envía a los productores a su portal. */
export function destinationFor( user: Pick<Profile, 'role'>, destination: string, ) {

  const adminDestination = /^\/admin(?:\/[\w-]+)*$/.test(destination);

  if (user.role === 'ADMIN') {
    return adminDestination ? destination : '/admin';
  }

  const producerDestination = /^\/(?:productor|productores)(?:\/|$)/.test(
    destination,
  );

  if (user.role === 'PRODUCER') {
    return producerDestination ? destination : '/productores/productos';
  }

  return producerDestination || adminDestination ? '/' : destination;
}

export const passwordValid = (password: string) => password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

export const AccountContext = createContext<null | {
  user: Profile | null;
  orders: Order[];
  login: (email: string, password: string) => Promise<Profile>;
  register: (input: CreateCustomerInput) => Promise<CustomerResponse>;
  socialLogin: (idToken: string, privacyAccepted: boolean) => Promise<Profile>;
  logout: () => Promise<boolean>;
  updateProfile: (values: Partial<Profile>) => void;
  changePassword: (current: string, next: string) => Promise<void>;
  recover: (token: string, next: string) => Promise<void>;
  placeOrder: (order: Order) => void;
}>(null);

export function useAccount() {

  const value = useContext(AccountContext);

  if (!value) {
    throw new Error('Falta AccountProvider');
  }

  return value;
}
