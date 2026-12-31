import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AuthForm } from '../components/AuthForm';
import { destinationFor, passwordValid, useAccount } from '../store/account';
import { forgotPassword } from '../api/client';
import './Access.css';

function AccessLayout({ children }: { children: ReactNode }) {

  return (
    <main className="access-layout">
      <div className="access-illustration">
        <img src="/img/final-figma/access.png" alt="" />
      </div>
      <div className="access-panel">
        <div className="access-content">{children}</div>
      </div>
    </main>
  );
}

export function Login() {

  const { user } = useAccount();
  const [params] = useSearchParams();
  const requested = params.get('continuar');
  // Solo se aceptan destinos internos conocidos; el portal de productores admite sus subrutas.
  const destination =
    requested === '/checkout' ||
    requested === '/mi-cuenta/compras' ||
    (requested !== null &&
      /^\/(?:productor|productores|admin)(\/[\w-]+)*$/.test(requested))
      ? requested
      : '/';

  if (user) {
    return <Navigate to={destinationFor(user, destination)} replace />;
  }

  return (
    <AccessLayout>
      <AuthForm destination={destination} />
    </AccessLayout>
  );
}

export function Recovery() {

  const [params, setParams] = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState('');
  const [stage, setStage] = useState<'email' | 'inbox' | 'password' | 'done'>(
    token ? 'password' : 'email',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const { recover } = useAccount();
  const loginPath = `/acceso?continuar=${encodeURIComponent(params.get('continuar') || '')}`;

  function requestRecovery(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const input = event.currentTarget.elements.namedItem(
      token ? 'password' : 'email',
    ) as HTMLInputElement;

    if (!input.validity.valid) {
      setError('El correo electrónico no es válido');

      return;
    }

    setEmail(input.value);

    setError('');

    setResent(false);

    void sendLink(input.value, false);
  }

  async function sendLink(address: string, resend: boolean) {

    setBusy(true);

    setError('');

    setResent(false);

    try {
      await forgotPassword(address);

      setStage('inbox');

      setResent(resend);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No se pudo enviar el correo.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));

    if (!passwordValid(password)) {
      setError('Usa al menos 8 caracteres, una letra y un número.');

      return;
    }

    if (password !== data.get('confirm')) {
      setError('Las contraseñas no coinciden.');

      return;
    }

    setError('');

    setBusy(true);

    try {
      if (!token) {
        throw new Error('El enlace no es válido.');
      }

      await recover(token, password);

      const clean = new URLSearchParams(params);

      clean.delete('token');

      setParams(clean, { replace: true });

      setStage('done');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos recuperar tu cuenta.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccessLayout>
      {stage === 'email' && (
        <>
          <h1>Recupera tu contraseña</h1>
          <p>Ingresa tu correo electrónico para recuperar tu contraseña.</p>
          <form className="account-form" noValidate onSubmit={requestRecovery}>
            <label>
              Correo
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nombre@ejemplo.com"
                defaultValue={email}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'recovery-error' : undefined}
              />
              {error && (
                <small
                  className="access-error"
                  id="recovery-error"
                  role="alert"
                >
                  {error}
                </small>
              )}
            </label>
            <button className="btn" type="submit" disabled={busy}>
              Enviar enlace <img src="/img/home-figma/arrow-white.svg" alt="" />
            </button>
          </form>
          <Link className="text-link access-return" to={loginPath}>
            Volver a iniciar sesión
          </Link>
        </>
      )}
      {stage === 'inbox' && (
        <>
          <h1>Revisa tu correo</h1>
          <p>
            Si existe una cuenta asociada a {email}, recibirás un enlace para
            restablecer tu contraseña.
          </p>
          {error && <small role="alert">{error}</small>}
          <div className="access-inbox-actions">
            <small>¿No recibiste el correo?</small>
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={() => sendLink(email, true)}
            >
              Reenviar correo{' '}
              <img src="/img/home-figma/arrow-white.svg" alt="" />
            </button>
            {resent && <small role="status">Reenvío solicitado.</small>}
            <button
              className="text-link"
              type="button"
              disabled={busy}
              onClick={() => {

                setError('');

                setStage('email');
              }}
            >
              Usar otro correo
            </button>
          </div>
        </>
      )}
      {stage === 'password' && (
        <>
          <h1>Crea una nueva contraseña</h1>
          <p>Ingresa una nueva contraseña para acceder a tu cuenta.</p>
          <form className="account-form" onSubmit={updatePassword}>
            <label>
              Nueva contraseña
              <input
                name="password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
              />
            </label>
            <label>
              Confirmar contraseña
              <input
                name="confirm"
                type="password"
                required
                autoComplete="new-password"
                placeholder="Repite tu nueva contraseña"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'reset-error' : undefined}
              />
              {error && (
                <small className="access-error" id="reset-error" role="alert">
                  {error}
                </small>
              )}
            </label>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? 'Actualizando…' : 'Actualizar contraseña'}{' '}
              <img src="/img/home-figma/arrow-white.svg" alt="" />
            </button>
          </form>
        </>
      )}
      {stage === 'done' && (
        <>
          <h1>Contraseña actualizada</h1>
          <p>Ya puedes iniciar sesión con tu nueva contraseña.</p>
          <Link className="btn" to={loginPath}>
            Volver a iniciar sesión{' '}
            <img src="/img/home-figma/arrow-white.svg" alt="" />
          </Link>
        </>
      )}
    </AccessLayout>
  );
}
