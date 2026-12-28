import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { useAccount } from '../../store/account';

export function Glyph({ name }: { name: string }) {

  return (
    <img className="adm-icon" alt="" src={'/img/admin/' + name + '.svg'} />
  );
}

export function Heading({ title, subtitle, }: { title: string; subtitle?: string; }) {

  return (
    <>
      <h1>{title}</h1>
      {subtitle && <p className="adm-sub">{subtitle}</p>}
    </>
  );
}

export function Failure({ error }: { error: unknown }) {

  const { logout } = useAccount();

  return (
    <div role="alert">
      {error instanceof Error
        ? error.message
        : 'No se pudieron obtener los datos.'}{' '}
      {error instanceof ApiError && error.status === 401 && (
        <Link onClick={logout} to="/acceso">
          Volver a iniciar sesión
        </Link>
      )}
    </div>
  );
}

/** El componente se vuelve a montar al cambiar de ruta. Cancela consultas pendientes. */
export function Remote<T>({ load, children, }: { load: (signal: AbortSignal) => Promise<T>; children: (data: T) => ReactNode; }) {

  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [attempt, retry] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    load(controller.signal)
      .then((result) => {

        if (!controller.signal.aborted) {
          setData(result);
        }
      })
      .catch((reason) => {

        if (!controller.signal.aborted) {
          setError(reason);
        }
      });

    return () => controller.abort();
  }, [load, attempt]);

  if (error) {
    return (
      <>
        <Failure error={error} />
        <button
          onClick={() => {

            setError(null);

            retry(attempt + 1);
          }}
        >
          Reintentar
        </button>
      </>
    );
  }

  return data === undefined ? <p role="status">Cargando…</p> : children(data);
}

export function Table({ headers, children, }: { headers: string[]; children: ReactNode; }) {

  return (
    <div className="adm-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
