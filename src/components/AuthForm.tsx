import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAccount, passwordValid } from '../store/account';
import { ApiError } from '../api/client';
import { useCart } from '../store/cart';
import { Modal } from './Modal';

export function AuthForm({ destination = '/mi-cuenta/compras', guest = false, }: { destination?: string; guest?: boolean; }) {

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [field, setField] = useState('');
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
      setField('password');

      setError(
        'Contraseña inválida. Usa entre 8 y 128 caracteres, una letra y un número.',
      );

      return;
    }

    if (creating && password !== data.get('confirm')) {
      setField('confirm');

      setError('Las contraseñas no coinciden.');

      return;
    }

    setField('');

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
      } else if (!creating && cause instanceof ApiError && (cause.status === 400 || cause.status === 401)) {
        setField('password');

        setError('El correo o la contraseña son inválidos');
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
      <h1>{creating ? 'Crea tu cuenta' : 'Iniciar sesión'}</h1>
      <p>
        {creating
          ? 'Es gratis y sencillo.'
          : 'Ingresa tus datos para acceder a tu cuenta.'}
      </p>
      {registeredEmail && !creating && !error && (
        <p role="status">
          Tu cuenta se creó correctamente. Ingresa tu contraseña para iniciar
          sesión.
        </p>
      )}
      {error && !field && (
        <div className="form-error" role="alert">
          <strong>No pudimos continuar</strong>
          <p>{error}</p>
        </div>
      )}
      <form
        className={
          creating
            ? 'account-form access-register'
            : 'account-form access-login'
        }
        key={String(creating)}
        onSubmit={submit}
      >
        {creating && (
          <label>
            Nombre completo
            <input
              name="name"
              required
              autoComplete="name"
              placeholder="Ingresa tu nombre completo"
              maxLength={80}
            />
          </label>
        )}
        <label>
          {creating ? 'Ingresa tu correo electrónico' : 'Correo'}
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={registeredEmail}
            placeholder={
              creating ? 'nombre@ejemplo.com' : 'Ingresa tu correo electrónico'
            }
          />
        </label>
        <label>
          {creating ? 'Crea una contraseña' : 'Contraseña'}
          <input
            placeholder={
              creating ? 'Mínimo 8 caracteres' : 'Ingresa tu contraseña'
            }
            name="password"
            type="password"
            required
            maxLength={creating ? 128 : undefined}
            autoComplete={creating ? 'new-password' : 'current-password'}
            aria-invalid={field === 'password'}
            aria-describedby={
              field === 'password' ? 'auth-password-error' : undefined
            }
          />
          {field === 'password' && (
            <small
              id="auth-password-error"
              className="access-error"
              role="alert"
            >
              {error}
            </small>
          )}
        </label>
        {creating && (
          <>
            <label>
              Confirma tu contraseña
              <input
                name="confirm"
                placeholder="Mínimo 8 caracteres"
                aria-invalid={field === 'confirm'}
                aria-describedby={
                  field === 'confirm' ? 'auth-confirm-error' : undefined
                }
                type="password"
                required
                autoComplete="new-password"
              />
            </label>
            {field === 'confirm' && (
              <small
                id="auth-confirm-error"
                className="access-error"
                role="alert"
              >
                {error}
              </small>
            )}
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
            ¿Olvidaste tu contraseña?{' '}
            <img src="/img/access-figma/lock.svg" alt="" />
          </Link>
        )}
        <button className="btn" disabled={busy} type="submit">
          {busy ? 'Procesando…' : creating ? 'Crear cuenta' : 'Iniciar sesión'}
          <img src="/img/home-figma/arrow-white.svg" alt="" />
        </button>
      </form>
      <button
        className={
          creating ? 'access-google access-google-register' : 'access-google'
        }
        type="button"
        disabled={busy}
        onClick={() => setProvider('Google')}
      >
        {creating && <img src="/img/access-figma/google-register.svg" alt="" />}
        Continuar con Google
        {!creating && <img src="/img/access-figma/google.svg" alt="" />}
      </button>
      <div className="auth-secondary-actions">
        <div className="auth-switch">
          {creating ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?'}{' '}
          <button
            className="text-link"
            disabled={busy}
            onClick={() => {

              setCreating(!creating);

              setField('');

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
