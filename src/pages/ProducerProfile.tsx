
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAccount } from '../store/account';

export function ProducerProfile() {
  const { user, updateProfile } = useAccount();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!user) {
    return <p>No encontramos los datos de tu cuenta.</p>;
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);

    updateProfile({
      name: String(data.get('name')).trim(),
      lastName: String(data.get('lastName')).trim(),
      phone: String(data.get('phone')).trim(),
      rut: String(data.get('rut')).trim(),
      address: String(data.get('address')).trim(),
    });

    setEditing(false);
    setSaved(true);
  }

  return (
    <section className="producer-profile">
      <header className="producer-profile-heading">
        <p className="producer-eyebrow">Mi cuenta</p>
        <h1>Mi perfil</h1>
        <p>Administra la información de tu cuenta de productor.</p>
      </header>

      {saved && (
        <p className="producer-profile-success" role="status">
          Tus datos se actualizaron correctamente.
        </p>
      )}

      {editing ? (
        <form
          className="producer-profile-form"
          onSubmit={saveProfile}
        >
          <label>
            Nombre
            <input
              name="name"
              defaultValue={user.name}
              required
            />
          </label>

          <label>
            Apellido
            <input
              name="lastName"
              defaultValue={user.lastName}
            />
          </label>

          <label>
            Correo electrónico
            <input
              type="email"
              value={user.email}
              disabled
            />
          </label>

          <label>
            Teléfono
            <input
              name="phone"
              type="tel"
              defaultValue={user.phone}
            />
          </label>

          <label>
            RUT
            <input
              name="rut"
              defaultValue={user.rut}
            />
          </label>

          <label>
            Dirección
            <input
              name="address"
              defaultValue={user.address}
            />
          </label>

          <div className="producer-profile-actions">
            <button
              type="button"
              className="producer-secondary-button"
              onClick={() => setEditing(false)}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="producer-primary-button"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      ) : (
        <section className="producer-profile-card">
          <div className="producer-profile-card-heading">
            <div>
              <h2>Información personal</h2>
              <p>Datos registrados en tu cuenta.</p>
            </div>

            <button
              type="button"
              className="producer-primary-button"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              Editar perfil
            </button>
          </div>

          <dl className="producer-profile-data">
            <div>
              <dt>Nombre completo</dt>
              <dd>{user.name} {user.lastName}</dd>
            </div>

            <div>
              <dt>Correo electrónico</dt>
              <dd>{user.email}</dd>
            </div>

            <div>
              <dt>Teléfono</dt>
              <dd>{user.phone || 'Sin agregar'}</dd>
            </div>

            <div>
              <dt>RUT</dt>
              <dd>{user.rut || 'Sin agregar'}</dd>
            </div>

            <div>
              <dt>Dirección</dt>
              <dd>{user.address || 'Sin agregar'}</dd>
            </div>
          </dl>
        </section>
      )}
    </section>
  );
}
