import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAccount, demoCredentials, passwordValid } from '../store/account';
import { useCart } from '../store/cart';
import { ApiError } from '../api/client';
import { Modal } from './Modal';

export function AuthForm({ destination = '/mi-cuenta/compras', guest = false, }: { destination?: string; guest?: boolean; }) {

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState('');
  const { login, register, socialLogin } = useAccount();
  const notify = useCart((state) => state.notify);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const password = String(data.get('password'));

    if (creating && !passwordValid(password)) {
      setError(
        'Contraseña inválida. Usa al menos 8 caracteres, una letra y un número.',
      );

      return;
    }

    setBusy(true);

    setError('');

    try {
      if (creating)
        await register(
          String(data.get('name')),
          String(data.get('email')),
          password,
        );
      else await login(String(data.get('email')), password);

      navigate(destination);
    } catch (cause) {
      setError(
        !creating &&
          cause instanceof ApiError &&
          (cause.status === 400 || cause.status === 401)
          ? 'Email o contraseña no corresponden.'
          : cause instanceof Error
            ? cause.message
            : 'No pudimos acceder a tu cuenta. Inténtalo nuevamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-content">
      {!creating && !guest && <AuthLogo />}
      <header className="auth-heading">
        <h1>{creating ? 'Crea tu cuenta' : 'Iniciar Sesión'}</h1>
        <p>
          {creating
            ? 'Es gratis y sencillo'
            : 'Introduce los datos de la cuenta'}
        </p>
      </header>
      <form className="account-form" key={String(creating)} onSubmit={submit}>
        {creating && (
          <label>
            Nombre completo
            <input
              name="name"
              required
              autoComplete="name"
              maxLength={80}
              placeholder="Escribe tu nombre"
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
            placeholder="Escribe tu correo electrónico"
          />
        </label>
        <label>
          Contraseña
          <input
            name="password"
            type="password"
            required
            placeholder="Escribe tu contraseña"
            autoComplete={creating ? 'new-password' : 'current-password'}
          />
        </label>
        {creating ? (
          <label className="auth-consent">
            <input type="checkbox" required />
            <span>
              Al crear una cuenta, aceptas los{' '}
              <strong>Términos y condiciones</strong>, y nuestra{' '}
              <strong>Política de privacidad.</strong>
            </span>
          </label>
        ) : (
          <Link
            className="text-link"
            to={`/recuperar-cuenta?continuar=${encodeURIComponent(destination)}`}
          >
            ¿Olvidaste tu contraseña?
          </Link>
        )}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn auth-submit" disabled={busy} type="submit">
          {busy ? 'Procesando…' : creating ? 'Crear cuenta' : 'Ingresar'}
        </button>
      </form>
      <div className="auth-social">
        <div className="auth-divider">
          <span className="auth-divider-line">
            <img src="/img/figma/login-imgLine52.svg" alt="" />
          </span>
          <span>o hazlo a través de otras cuentas</span>
          <span className="auth-divider-line">
            <img src="/img/figma/login-imgLine53.svg" alt="" />
          </span>
        </div>
        <div className="social-login">
          {['Google', 'Apple', 'Facebook'].map((name) => (
            <button
              key={name}
              className="btn outline"
              type="button"
              onClick={() => setProvider(name)}
            >
              <img
                src={`/img/figma/login-${name === 'Google' ? 'imgSearch1' : name === 'Apple' ? 'imgVector' : 'imgVector1'}.svg`}
                alt={name}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="auth-secondary-actions">
        <div>
          {creating ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?'}{' '}
          <button
            className="text-link"
            type="button"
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
            type="button"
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
    </div>
  );
}

export function AuthLogo() {

  return (
    <div className="auth-logo">
      <img
        src="/img/figma/login-imgLogoCompletoBuenOrigen3.png"
        alt="Buen Origen"
      />
    </div>
  );
}
