import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { destinationFor, useAccount } from '../store/account';

type GoogleIdentity = {
  initialize: (config: { client_id: string; callback: (response: { credential: string }) => void; }) => void;
  renderButton: ( element: HTMLElement, options: { theme: string; text: string }, ) => void;
};

let identity: Promise<GoogleIdentity> | undefined;

function loadGoogle() {

  if (!identity) {
    identity = new Promise<GoogleIdentity>((resolve, reject) => {

      const script = document.createElement('script');

      script.src = 'https://accounts.google.com/gsi/client';

      script.async = true;

      script.onload = () => {

        const api = (
          window as Window & { google?: { accounts: { id: GoogleIdentity } } }
        ).google?.accounts.id;

        if (api) {
          resolve(api);
        } else {
          reject();
        }
      };

      script.onerror = () => reject();

      document.head.append(script);
    });
  }

  return identity;
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Google entrega la credencial al callback. Solo Oracle establece la sesión web. */
export function GoogleAccess({ destination }: { destination: string }) {

  const { socialLogin } = useAccount();
  const navigate = useNavigate();
  const container = useRef<HTMLDivElement>(null);
  const consent = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {

    let active = true;

    loadGoogle()
      .then((api) => {

        if (!active || !container.current) {
          return;
        }

        api.initialize({
          client_id: googleClientId,
          callback: async ({ credential }) => {

            if (!active) {
              return;
            }

            setBusy(true);

            setError('');

            try {
              const profile = await socialLogin(
                credential,
                !!consent.current?.checked,
              );

              navigate(destinationFor(profile, destination));
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : 'No se pudo iniciar sesión con Google.',
              );
            } finally {
              setBusy(false);
            }
          },
        });

        api.renderButton(container.current, {
          theme: 'outline',
          text: 'continue_with',
        });
      })
      .catch(() => {

        if (active) {
          setError(
            'Google no está disponible. Intenta iniciar sesión con tu correo.',
          );
        }
      });

    return () => {

      active = false;
    };
  }, [destination, navigate, socialLogin]);

  return (
    <>
      <label>
        <input ref={consent} type="checkbox" /> Acepto la política de privacidad
        (obligatorio para cuentas nuevas).
      </label>
      <div ref={container} hidden={busy} />
      {busy && <p role="status">Ingresando…</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
