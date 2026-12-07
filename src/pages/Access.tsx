import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthForm, AuthLogo } from '../components/AuthForm';
import { useAccount } from '../store/account';

function AccessLayout({ children }: { children: ReactNode }) {

  return (
    <main className="auth-layout">
      <div className="auth-forest" role="img" aria-label="Bosque verde" />
      <div className="auth-page">{children}</div>
    </main>
  );
}

export function Login() {

  const [params] = useSearchParams();
  const destination =
    params.get('continuar') === '/checkout'
      ? '/checkout'
      : '/mi-cuenta/compras';

  return (
    <AccessLayout>
      <AuthForm destination={destination} />
    </AccessLayout>
  );
}

export function Recovery() {

  const [email, setEmail] = useState('');
  const [stage, setStage] = useState<'email' | 'inbox' | 'password' | 'done'>(
    'email',
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { recover } = useAccount();
  const [params] = useSearchParams();
  const checkout = params.get('continuar') === '/checkout';
  const loginUrl = checkout ? '/acceso?continuar=%2Fcheckout' : '/acceso';

  function requestRecovery(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    setEmail(String(new FormData(event.currentTarget).get('email')).trim());

    setStage('inbox');
  }

  function verifyCode(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    if (new FormData(event.currentTarget).get('code') !== '123456') {
      setError(
        'El código de recuperación es incorrecto. Inténtalo nuevamente.',
      );

      return;
    }

    setError('');

    setStage('password');
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));

    if (password !== data.get('confirm')) {
      setError('Las contraseñas no coinciden.');

      return;
    }

    setBusy(true);

    setError('');

    try {
      await recover(email, password);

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

  const feedback = error && (
    <p className="auth-error" role="alert">
      {error}
    </p>
  );

  return (
    <AccessLayout>
      <section
        className={
          stage === 'inbox' ? 'auth-content auth-inbox' : 'auth-content'
        }
      >
        <AuthLogo />
        {stage === 'email' && (
          <>
            <header className="auth-heading">
              <h1>Recupera tu contraseña</h1>
              <p>Ingresa tu correo electrónico para recuperar tu cuenta.</p>
            </header>
            <form className="account-form" onSubmit={requestRecovery}>
              <label>
                Correo
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  defaultValue={email}
                  placeholder="Escribe tu correo electrónico"
                />
              </label>
              <button className="btn auth-submit">Continuar</button>
            </form>
          </>
        )}
        {stage === 'inbox' && (
          <>
            <header className="auth-heading">
              <h1>Revisa tu correo</h1>
              <p>
                En el flujo de recuperación recibirías un enlace en {email}.
              </p>
              <p>
                Esta demostración funciona en el navegador. Usa el código 123456
                para continuar.
              </p>
            </header>
            <form className="account-form" onSubmit={verifyCode}>
              <label>
                Código de recuperación
                <input
                  name="code"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </label>
              {feedback}
              <button className="btn auth-submit">Continuar</button>
            </form>
          </>
        )}
        {stage === 'password' && (
          <>
            <header className="auth-heading">
              <h1>Crea una nueva contraseña</h1>
              <p>
                Ingresa una nueva contraseña para recuperar el acceso a tu
                cuenta.
              </p>
            </header>
            <form className="account-form" onSubmit={updatePassword}>
              <label>
                Nueva contraseña
                <input
                  name="password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Ingresa tu nueva contraseña"
                />
              </label>
              <label>
                Confirmar contraseña
                <input
                  name="confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Escribe tu nueva contraseña"
                />
              </label>
              {feedback}
              <button className="btn auth-submit" disabled={busy}>
                {busy ? 'Actualizando…' : 'Actualizar contraseña'}
              </button>
            </form>
          </>
        )}
        {stage === 'done' && (
          <header className="auth-heading">
            <h1>Contraseña actualizada</h1>
            <p>
              Ya puedes iniciar sesión con tu nueva contraseña en este
              navegador.
            </p>
          </header>
        )}
        <div className="auth-secondary-actions">
          {(stage === 'inbox' || stage === 'password') && (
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
          )}
          <Link
            className={stage === 'done' ? 'btn auth-submit' : 'text-link'}
            to={loginUrl}
          >
            Volver a iniciar sesión
          </Link>
        </div>
      </section>
    </AccessLayout>
  );
}
