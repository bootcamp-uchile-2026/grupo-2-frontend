import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAccount, demoCredentials, passwordValid } from '../store/account';
import { ApiError } from '../api/client';
import { useCart } from '../store/cart';
import { Modal } from './Modal';

export function AuthForm({ destination = '/mi-cuenta/compras', guest = false, }: { destination?: string; guest?: boolean; }) {

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState('');
  const { login, register, socialLogin } = useAccount();
  const notify = useCart((state) => state.notify);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));
    const email = String(data.get('email'));
    const firstName = String(data.get('name') ?? '').trim();
    const privacyAccepted = data.has('privacyAccepted');

    if (creating && (!firstName || !privacyAccepted)) {
      setError('Escribe tu nombre y acepta la política de privacidad.');

      return;
    }

    if (creating && (password.length > 128 || !passwordValid(password))) {
      setError(
        'Contraseña inválida. Usa entre 8 y 128 caracteres, una letra y un número.',
      );

      return;
    }

    if (creating && password !== data.get('confirm')) {
      setError('Las contraseñas no coinciden.');

      return;
    }

    setBusy(true);

    setError('');

    let accountCreated = false;

    try {
      if (creating) {
        await register({ firstName, email, password, privacyAccepted });

        accountCreated = true;
      }

      await login(email, password);

      navigate(destination);
    } catch (cause) {
      if (accountCreated) {
        setRegisteredEmail(email.trim().toLowerCase());

        setCreating(false);
      } else if (creating && cause instanceof ApiError && cause.status === 409) {
        setError(
          'Ya existe una cuenta con este correo. Puedes iniciar sesión.',
        );
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : 'No pudimos continuar. Inténtalo nuevamente.',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>{creating ? 'Crea tu cuenta' : 'Iniciar Sesión'}</h1>
      <p>
        {creating ? 'Es gratis y sencillo' : 'Introduce los datos de la cuenta'}
      </p>
      {registeredEmail && !creating && !error && (
        <p role="status">
          Tu cuenta se creó correctamente. Ingresa tu contraseña para iniciar
          sesión.
        </p>
      )}
      {error && (
        <div className="form-error" role="alert">
          <strong>No pudimos continuar</strong>
          <p>{error}</p>
        </div>
      )}
      <form className="account-form" key={String(creating)} onSubmit={submit}>
        {creating && (
          <label>
            Nombre
            <input
              name="name"
              required
              autoComplete="given-name"
              maxLength={80}
            />
          </label>
        )}
        <label>
          Correo
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={registeredEmail}
            placeholder="Escribe tu correo electrónico"
          />
        </label>
        <label>
          Contraseña
          <input
            placeholder="Escribe tu contraseña"
            name="password"
            type="password"
            required
            maxLength={creating ? 128 : undefined}
            autoComplete={creating ? 'new-password' : 'current-password'}
            aria-describedby={creating ? 'password-help' : undefined}
          />
        </label>
        {creating && (
          <>
            <small id="password-help">
              Entre 8 y 128 caracteres, una letra y un número.
            </small>
            <label>
              Repite tu contraseña
              <input
                name="confirm"
                type="password"
                required
                autoComplete="new-password"
              />
            </label>
            <label className="auth-privacy">
              <input name="privacyAccepted" type="checkbox" required />
              <span>Acepto la política de privacidad.</span>
            </label>
          </>
        )}
        {!creating && (
          <Link
            className="text-link auth-recovery-link"
            to={`/recuperar-cuenta?continuar=${encodeURIComponent(destination)}`}
          >
            ¿Olvidaste tu contraseña?
          </Link>
        )}
        <button className="btn" disabled={busy} type="submit">
          {busy ? 'Procesando…' : creating ? 'Crear cuenta' : 'Ingresar'}
        </button>
      </form>
      <div className="auth-divider">
        <img src="/img/figma/login-imgLine52.svg" alt="" />
        <span>o hazlo a través de otras cuentas</span>
        <img src="/img/figma/login-imgLine53.svg" alt="" />
      </div>
      <div className="social-login">
        {['Google', 'Apple', 'Facebook'].map((name) => (
          <button
            key={name}
            className="btn outline"
            disabled={busy}
            onClick={() => setProvider(name)}
          >
            <img
              src={`/img/figma/login-${name === 'Google' ? 'imgSearch1' : name === 'Apple' ? 'imgVector' : 'imgVector1'}.svg`}
              alt={name}
            />
          </button>
        ))}
      </div>
      <div className="auth-secondary-actions">
        <div className="auth-switch">
          {creating ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?'}{' '}
          <button
            className="text-link"
            disabled={busy}
            onClick={() => {

              setCreating(!creating);

              setError('');
            }}
          >
            {creating ? 'Inicia sesión' : 'Regístrate'}
          </button>
        </div>
        {guest && (
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() => navigate('/checkout')}
          >
            Continuar como invitado
          </button>
        )}
      </div>
      <details className="demo-details">
        <summary>Probar con una cuenta de demostración</summary>
        <p>
          Correo: {demoCredentials.email}
          <br />
          Contraseña: {demoCredentials.password}
        </p>
      </details>
      {provider && (
        <Modal
          title={`Continuar con ${provider}`}
          onClose={() => setProvider('')}
        >
          <p>
            Este acceso es una demostración del prototipo. No se conectará con
            tu cuenta real de {provider}.
          </p>
          <div className="modal-actions">
            <button className="btn outline" onClick={() => setProvider('')}>
              Cancelar
            </button>
            <button
              className="btn"
              onClick={() => {

                socialLogin(provider);

                setProvider('');

                notify(`Accediste con la cuenta de prueba de ${provider}`);

                navigate(destination);
              }}
            >
              Usar cuenta de prueba
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
