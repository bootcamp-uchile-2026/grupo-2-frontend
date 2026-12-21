import { useState } from 'react';
import type { ReactNode } from 'react';
import { AccountContext, readStored, passwordHash, passwordValid } from './account';
import { ApiError, createCustomer, getCustomerGreenPoints, login as loginRequest } from '../api/client';
import type { AccountRecord, Profile, Order } from './account';

function publicProfile(record: AccountRecord): Profile {

  const { passwordHash: _hash, salt: _salt, ...profile } = record;

  return profile;
}

export function AccountProvider({ children }: { children: ReactNode }) {

  const [user, setUser] = useState<Profile | null>(() => {

    const id = sessionStorage.getItem('eco-session');
    const record = readStored<AccountRecord[]>('eco-accounts', []).find(
      (account) => account.id === id,
    );

    return record ? publicProfile(record) : null;
  });
  const [orders, setOrders] = useState<Order[]>(() => readStored('eco-orders', []),
  );

  function startSession(record: AccountRecord) {

    sessionStorage.setItem('eco-session', record.id);

    setUser(publicProfile(record));

    return publicProfile(record);
  }

  async function login(email: string, password: string) {

    const normalized = email.trim().toLowerCase();
    const accounts = readStored<AccountRecord[]>('eco-accounts', []);
    const local = accounts.find((account) => account.email === normalized);

    try {
      const { access_token: accessToken, user: authenticated } =
        await loginRequest(normalized, password);

      // Se guarda una copia local para que perfil, pedidos y cambio de contraseña sigan funcionando.
      const salt = crypto.randomUUID();
      // Se conserva el id y los cambios de perfil hechos en este navegador (pedidos y puntos dependen de ellos).
      const greenPoints =
        authenticated.customerId == null
          ? undefined
          : await getCustomerGreenPoints(
              authenticated.customerId,
              accessToken,
            ).catch(() => undefined);
      const record: AccountRecord = {
        name: authenticated.firstName,
        lastName: authenticated.lastName ?? '',
        phone: '',
        rut: '',
        address: '',
        ...local,
        points: greenPoints ?? local?.points ?? 0,
        id: local?.id ?? String(authenticated.id),
        email: normalized,
        role: authenticated.role,
        customerId: authenticated.customerId,
        producerId: authenticated.producerId,
        salt,
        passwordHash: await passwordHash(password, salt),
      };

      localStorage.setItem(
        'eco-accounts',
        JSON.stringify([
          ...accounts.filter((account) => account.email !== normalized),
          record,
        ]),
      );

      sessionStorage.setItem('eco-token', accessToken);

      return startSession(record);
    } catch (cause) {
      // Las cuentas del prototipo creadas antes del registro REST siguen siendo locales.
      if (!(cause instanceof ApiError) || cause.status !== 401) {
        throw cause;
      }

      if (!local?.salt || local.provider || local.role || (await passwordHash(password, local.salt)) !== local.passwordHash) {
        throw cause;
      }

      return startSession(local);
    }
  }

  function socialLogin(provider: string) {

    const accounts = readStored<AccountRecord[]>('eco-accounts', []);
    const record = accounts.find(
      (account) => account.provider === provider,
    ) || {
      id: crypto.randomUUID(),
      name: 'Cuenta de prueba',
      lastName: '',
      email: `${provider.toLowerCase()}@example.com`,
      phone: '',
      rut: '',
      address: '',
      points: 0,
      provider,
      salt: '',
      passwordHash: '',
    };

    if (!accounts.some((account) => account.id === record.id)) {
      localStorage.setItem(
        'eco-accounts',
        JSON.stringify([...accounts, record]),
      );
    }

    startSession(record);
  }

  function logout() {

    sessionStorage.removeItem('eco-session');

    sessionStorage.removeItem('eco-token');

    setUser(null);
  }

  function updateProfile(values: Partial<Profile>) {

    if (!user) {
      return;
    }

    const updated = { ...user, ...values, id: user.id, email: user.email };
    const accounts = readStored<AccountRecord[]>('eco-accounts', []).map(
      (account) => account.id === user.id ? { ...account, ...updated } : account,
    );

    localStorage.setItem('eco-accounts', JSON.stringify(accounts));

    setUser(updated);
  }

  async function replacePassword(id: string, next: string) {

    if (!passwordValid(next)) {
      throw new Error(
        'Contraseña inválida. Usa al menos 8 caracteres, una letra y un número.',
      );
    }

    const accounts = readStored<AccountRecord[]>('eco-accounts', []);
    const salt = crypto.randomUUID();
    const hash = await passwordHash(next, salt);

    localStorage.setItem(
      'eco-accounts',
      JSON.stringify(
        accounts.map((account) => account.id === id
            ? { ...account, salt, passwordHash: hash }
            : account,
        ),
      ),
    );
  }

  async function changePassword(current: string, next: string) {

    const record = readStored<AccountRecord[]>('eco-accounts', []).find(
      (account) => account.id === user?.id,
    );

    if (!record?.salt || (await passwordHash(current, record.salt)) !== record.passwordHash) {
      throw new Error('La contraseña actual es incorrecta.');
    }

    await replacePassword(record.id, next);
  }

  async function recover(email: string, next: string) {

    const record = readStored<AccountRecord[]>('eco-accounts', []).find(
      (account) => account.email === email.trim().toLowerCase() &&
        !account.provider &&
        !account.role,
    );

    if (!record) {
      throw new Error(
        'No encontramos una cuenta con ese correo. Revisa tus datos o crea una cuenta.',
      );
    }

    await replacePassword(record.id, next);
  }

  function placeOrder(order: Order) {

    const updated = [...readStored<Order[]>('eco-orders', []), order];

    localStorage.setItem('eco-orders', JSON.stringify(updated));

    setOrders(updated);

    if (user) {
      updateProfile({
        points:
          Math.max(
            0,
            user.points -
              (order.redeemedPoints ??
                (order.payment === 'Puntos Verdes' ? order.total : 0)),
          ) + order.points,
      });
    }
  }

  return (
    <AccountContext.Provider
      value={{
        user,
        orders,
        login,
        register: createCustomer,
        socialLogin,
        logout,
        updateProfile,
        changePassword,
        recover,
        placeOrder,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}
