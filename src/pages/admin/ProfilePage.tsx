import { code, date } from './format';
import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom';
import { producer, statistics, editProducer, setAccess, catalog } from '../../api/admin';
import type { Producer } from '../../api/admin';
import { Modal } from '../../components/Modal';
import { Glyph, Failure, Remote, Heading } from './shared';
import { Avatar } from './Directory';

export function ProfilePage({ edit = false }: { edit?: boolean }) {

  const id = Number(useParams().id);
  const load = useCallback(
    async (signal: AbortSignal) => {

      const [person, info] = await Promise.all([
        producer(id, signal),
        catalog(signal).catch(() => null),
      ]);
      const categories = info?.categories
        .filter((c) => info.items.some((i) => i.producerId === id && i.categoryId === c.id),
        )
        .map((c) => c.name)
        .join(', ');

      return { person, categories: categories || 'Sin información' };
    },
    [id],
  );

  if (!Number.isSafeInteger(id) || id <= 0) {
    return <Navigate replace to="/admin/productores" />;
  }

  return (
    <Remote load={load}>{(data) => <Profile {...data} edit={edit} />}</Remote>
  );
}

function Profile({ person, categories, edit, }: { person: Producer; categories: string; edit: boolean; }) {

  const navigate = useNavigate();
  const { state } = useLocation();
  const [p, setPerson] = useState(person);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState(
    state?.saved ? 'Cambios guardados correctamente' : '',
  );
  const stats = useCallback(
    (signal: AbortSignal) => statistics(p.id, signal),
    [p.id],
  );
  const path = '/admin/productores/' + p.id;
  const name = p.firstName + ' ' + (p.lastName ?? '');
  const action = p.isActive ? 'Deshabilitar' : 'Rehabilitar';

  async function save(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const changes = Object.fromEntries(
      ['firstName', 'lastName', 'email', 'phone', 'businessName'].map((key) => [
        key,
        String(form.get(key)).trim(),
      ]),
    );

    if (!changes.firstName || !changes.lastName || !changes.businessName) {
      setError(new Error('Completa los campos obligatorios.'));

      return;
    }

    setBusy(true);

    setError(null);

    try {
      await editProducer(p.id, { ...changes, phone: changes.phone || null });

      navigate(path, { replace: true, state: { saved: true } });
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {

    setBusy(true);

    setError(null);

    setNotice('');

    try {
      setPerson(await setAccess(p.id, !p.isActive));

      setNotice('Estado actualizado correctamente');

      setConfirm(false);

      setOpen(false);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  if (edit) {
    return (
      <form onSubmit={save}>
        <div className="adm-actions">
          <Link className="adm-secondary" to={path}>
            Cancelar <Glyph name="Close" />
          </Link>
          <button className="adm-primary" disabled={busy}>
            Guardar cambios <Glyph name="Save" />
          </button>
        </div>
        <Link to="/admin/productores">
          Volver a productores <Glyph name="Undo" />
        </Link>
        <Heading
          title="Editar perfil"
          subtitle={'Productores / ' + name + ' / Editar'}
        />
        <h3>Información del productor</h3>
        <div className="adm-fields">
          <label>
            Nombre *
            <input required name="firstName" defaultValue={p.firstName} />
          </label>
          <label>
            Apellido *
            <input required name="lastName" defaultValue={p.lastName ?? ''} />
          </label>
          <label>
            Correo electrónico *
            <input required type="email" name="email" defaultValue={p.email} />
          </label>
          <label>
            Teléfono
            <input type="tel" name="phone" defaultValue={p.phone ?? ''} />
          </label>
        </div>
        <h2>Información Comercial</h2>
        <div className="adm-fields">
          <label>
            Nombre del emprendimiento *
            <input required name="businessName" defaultValue={p.businessName} />
          </label>
          <label>
            Categoría
            <input readOnly value={categories} />
          </label>
        </div>
        <p>*Campos obligatorios</p>
        <p className="adm-note">
          <Glyph name="LockAlt" /> Los cambios se aplicarán al perfil del
          productor. Las publicaciones no se modifican desde esta pantalla.
        </p>
        {!!error && <Failure error={error} />}
      </form>
    );
  }

  return (
    <>
      <div className="adm-actions">
        <Link className="adm-secondary" to={path + '/editar'}>
          Editar perfil <Glyph name="Edit" />
        </Link>
        <button aria-expanded={open} onClick={() => setOpen(!open)}>
          Más acciones
        </button>
        {open && (
          <button
            onClick={() => {

              setError(null);

              setConfirm(true);
            }}
          >
            {action} perfil
          </button>
        )}
      </div>
      <Heading
        title={name}
        subtitle={'Productores / Detalle de perfil · ' + code(p.id)}
      />
      {notice && <p role="status">{notice}</p>}
      <p>
        <span className={p.isActive ? 'badge' : 'badge pending'}>
          {p.isActive ? 'Activo' : 'Deshabilitado'}
        </span>
      </p>
      <div className="adm-panels">
        <article>
          <h3>Información del productor</h3>
          <Avatar person={p} />
          <h2>{name}</h2>
          {p.businessName}
          <hr />
          <dl>
            <dt>Correo electrónico</dt>
            <dd>{p.email}</dd>
            <dt>Teléfono</dt>
            <dd>{p.phone || 'Sin teléfono'}</dd>
            <dt>Fecha de registro</dt>
            <dd>{date(p.createdAt)}</dd>
            <dt>Categoría</dt>
            <dd>{categories}</dd>
          </dl>
        </article>
        <article>
          <h3>Actividad del productor</h3>
          <Remote load={stats}>
            {(s) => (
              <dl>
                <dt>Productos publicados</dt>
                <dd>{s.activeProducts}</dd>
                <dt>Artículos pendientes de preparación</dt>
                <dd>{s.pendingPreparationItems}</dd>
              </dl>
            )}
          </Remote>
        </article>
      </div>
      <Link to="/admin/productores">
        Volver a productores <Glyph name="Undo" />
      </Link>
      {confirm && (
        <Modal
          title={action + ' perfil'}
          onClose={() => {

            if (!busy) {
              setConfirm(false);
            }
          }}
        >
          <p>
            ¿Quieres {action.toLowerCase()} el acceso de {name} al portal? El
            perfil se conservará.
          </p>
          {!!error && <Failure error={error} />}
          <div className="adm-actions">
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Cancelar
            </button>
            <button disabled={busy} className="adm-primary" onClick={toggle}>
              {action}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
