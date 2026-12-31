import { useAccount } from '../../store/account';

/** Productor de la sesión (rol PRODUCER de POST /auth/login/web), o null si la cuenta no administra una tienda. */
export function useProducerId() {

  const { user } = useAccount();

  return user?.role === 'PRODUCER' && user.producerId ? user.producerId : null;
}
