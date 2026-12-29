import { useState, useCallback } from 'react';
import type { FormEvent } from 'react';
import { getProfile, saveProfile } from '../api/producer';
import type { ShopProfile } from '../api/producer';
import { Remote, Failure } from './admin/shared';
import { useProducerId } from '../components/producer/useProducerId';
import { useAccount } from '../store/account';

export function ProducerProfile() {

  const id = useProducerId();
  const load = useCallback(
    (signal: AbortSignal) => getProfile(id!, signal),
    [id],
  );

  if (!id) {
    return null;
  }

  return (
    <section className="shop-content">
      <h1 className="producer-title">Mi perfil</h1>
      <Remote key={id} load={load}>
        {(profile) => <ProfileForm initial={profile} />}
      </Remote>
    </section>
  );
}

const fields = {
  firstName: 'Nombre',
  lastName: 'Apellido',
  phone: 'Teléfono',
  businessName: 'Nombre del emprendimiento',
  location: 'Ubicación',
  websiteUrl: 'Sitio web',
  description: 'Descripción',
};

function ProfileForm({ initial }: { initial: ShopProfile }) {

  const { updateProfile } = useAccount();
  const [profile, setProfile] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {

    e.preventDefault();

    const data = new FormData(e.currentTarget);
    const changes = Object.fromEntries(
      (Object.keys(fields) as (keyof typeof fields)[])
        .map((key) => [key, String(data.get(key)).trim() || null])
        .filter(
          ([key, value]) => profile[key as keyof typeof fields] !== value,
        ),
    );

    if (changes.firstName === null || changes.businessName === null) {
      setError(new Error('Completa el nombre y el emprendimiento.'));

      return;
    }

    if (!Object.keys(changes).length) {
      setEditing(false);

      setError(null);

      return;
    }

    setBusy(true);

    setError(null);

    try {
      const result = await saveProfile(profile.id, changes);

      setProfile(result);

      updateProfile({
        name: result.firstName,
        lastName: result.lastName ?? '',
        phone: result.phone ?? '',
      });

      setEditing(false);

      setSaved(true);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <p>{profile.email}</p>
      <div className="shop-grid">
        {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
          <label className="producer-field" key={key}>
            <span className="producer-label">{fields[key]}</span>
            {editing ? (
              <input
                name={key}
                type={
                  key === 'websiteUrl'
                    ? 'url'
                    : key === 'phone'
                      ? 'tel'
                      : 'text'
                }
                className="producer-input"
                required={key === 'firstName' || key === 'businessName'}
                defaultValue={profile[key] ?? ''}
              />
            ) : (
              <span>{profile[key] || 'Sin información'}</span>
            )}
          </label>
        ))}
      </div>
      {!!error && <Failure error={error} />}
      {saved && <p role="status">Perfil actualizado</p>}
      {editing ? (
        <>
          <button disabled={busy} className="producer-btn primary">
            Guardar cambios
          </button>{' '}
          <button
            type="button"
            disabled={busy}
            className="producer-btn soft"
            onClick={() => {

              setEditing(false);

              setError(null);
            }}
          >
            Cancelar
          </button>
        </>
      ) : (
        <button
          key="edit"
          className="producer-btn primary"
          type="button"
          onClick={() => {

            setEditing(true);

            setSaved(false);
          }}
        >
          Editar perfil
        </button>
      )}
    </form>
  );
}
