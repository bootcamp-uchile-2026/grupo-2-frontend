import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AccountContext, readStored, passwordValid } from './account';
import { ApiError, changeCustomerPassword, googleLogin, logoutWeb, resetPassword, createCustomer, getCustomerGreenPoints, login as loginRequest } from '../api/client';
import type { LoginResponse } from '../api/client';
import { useCart } from './cart';
import type { AccountRecord, Profile, Order } from './account';

function publicProfile(record: AccountRecord): Profile {

  const { passwordHash: _hash, salt: _salt, ...profile } = record;

  return profile;
}

export function AccountProvider({ children }: { children: ReactNode }) {

  const [user, setUser] = useState<Profile | null>(() => readStored('eco-web-profile', null),
  );
  const notify = useCart((state) => state.notify);

  function clearSession() {

    localStorage.removeItem('eco-web-profile');

    setUser(null);
  }

  useEffect(() => {

    sessionStorage.removeItem('eco-token');

    sessionStorage.removeItem('eco-session');

    const old = readStored<AccountRecord[]>('eco-accounts', []);

    if (old.some((record) => record.passwordHash || record.salt)) {
      localStorage.setItem(
        'eco-accounts',
        JSON.stringify(old.map(publicProfile)),
      );
    }

    function sync(event: StorageEvent) {

      if (event.key === 'eco-web-profile' || event.key === null) {
        setUser(readStored('eco-web-profile', null));
      }
    }

    window.addEventListener('storage', sync);

    window.addEventListener('bo:expired', clearSession);

    return () => {

      window.removeEventListener('storage', sync);

      window.removeEventListener('bo:expired', clearSession);
    };
  }, []);

  const [orders, setOrders] = useState<Order[]>(() => readStored('eco-orders', []),
  );

  // La copia del perfil solo sirve para mostrar la interfaz. El backend valida la cookie en cada operación.
  async function startSession({ user: authenticated }: LoginResponse) {

    const accounts = readStored<AccountRecord[]>('eco-accounts', []);
    const local = accounts.find(
      (account) => account.email === authenticated.email,
    );
    let points = local?.points ?? 0;

    if (authenticated.customerId != null) {
      try {
        points =
          (await getCustomerGreenPoints(authenticated.customerId)) ?? points;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          throw error;
        }
      }
    }

    const profile: Profile = {
      name: authenticated.firstName,
      lastName: authenticated.lastName ?? '',
      phone: local?.phone ?? '',
      rut: local?.rut ?? '',
      address: local?.address ?? '',
      points,
      id: String(authenticated.id),
      email: authenticated.email,
      role: authenticated.role,
      customerId: authenticated.customerId,
      producerId: authenticated.producerId,
    };

    localStorage.setItem(
      'eco-accounts',
      JSON.stringify([
        ...accounts.filter((account) => account.email !== profile.email),
        profile,
      ]),
    );

    localStorage.setItem('eco-web-profile', JSON.stringify(profile));

    setUser(profile);

    return profile;
  }

  async function login(email: string, password: string) {

    return startSession(await loginRequest(email, password));
  }

  async function socialLogin(idToken: string, privacyAccepted: boolean) {

    return startSession(await googleLogin(idToken, privacyAccepted));
  }

  async function logout() {

    try {
      await logoutWeb();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        notify('No se pudo cerrar la sesión. Inténtalo nuevamente.');

        return false;
      }
    }

    clearSession();

    return true;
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

    localStorage.setItem('eco-web-profile', JSON.stringify(updated));

    setUser(updated);
  }

  async function changePassword(current: string, next: string) {

    if (!user?.customerId || !passwordValid(next)) {
      throw new Error('Revisa la cuenta y la nueva contraseña.');
    }

    await changeCustomerPassword(user.customerId, current, next);

    clearSession();
  }

  async function recover(token: string, next: string) {

    await resetPassword(token, next);

    clearSession();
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
