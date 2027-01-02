import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAccount } from '../store/account';
import { summary } from '../api/admin';
import { Glyph, Heading, Remote } from './admin/shared';
import { Directory } from './admin/Directory';
import { ProfilePage } from './admin/ProfilePage';
import { OrderPage } from './admin/OrderPage';
import './producer/Producer.css';
import './admin/Admin.css';

const sections = {
  '': 'Inicio',
  productores: 'Productores',
  pedidos: 'Pedidos',
  productos: 'Productos',
  perfil: 'Mi perfil',
};

function Dashboard() {

  return (
    <>
      <Heading
        title="Panel de administración"
        subtitle="Gestiona el ecommerce de productos sustentables Buen Origen"
      />
      <div className="adm-cards">
        {Object.entries({
          productores:
            'Consulta perfiles, modifica datos comerciales y controla el acceso al portal.',
          pedidos:
            'Consulta las compras y actualiza las etapas de preparación y despacho.',
        }).map(([key, copy]) => (
          <article key={key}>
            <h3>Gestión de {key}</h3>
            <p>{copy}</p>
            <Link className="adm-primary" to={'/admin/' + key}>
              Ver {key} <Glyph name="ArrowRight" />
            </Link>
          </article>
        ))}
      </div>
      <h2>Resumen de actividad</h2>
      <Remote load={summary}>
        {(s) => (
          <div className="adm-counts">
            <article>
              Productores registrados<strong>{s.total}</strong>
              <span>
                {s.active} {s.active === 1 ? 'activo' : 'activos'} –{' '}
                {s.total - s.active}{' '}
                {s.total - s.active === 1 ? 'deshabilitado' : 'deshabilitados'}
              </span>
            </article>
            <article>
              Pedidos recibidos<strong>{s.confirmedOrders}</strong>
              <span>Pendiente de preparación</span>
            </article>
            <article>
              Pedidos en preparación<strong>{s.preparingOrders}</strong>
              <span>En proceso de armado</span>
            </article>
          </div>
        )}
      </Remote>
      <small className="sr-only">Indicadores de pedidos del mes.</small>
    </>
  );
}

export function Admin() {

  const { user, logout } = useAccount();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {

    window.scrollTo(0, 0);
  }, [pathname]);

  if (!user) {
    return (
      <Navigate
        replace
        to={'/acceso?continuar=' + encodeURIComponent(pathname)}
      />
    );
  }

  if (user.role !== 'ADMIN') {
    return <Navigate replace to="/" />;
  }

  return (
    <div className="producer-portal adm">
      <header className="producer-topbar">
        <Link to="/" className="producer-brand">
          <img src="/img/hito3/logo-white.png" alt="Buen Origen" />
        </Link>
        <span className="producer-portal-name">Portal de productores</span>
        <span className="producer-greeting">¡Hola Administrador!</span>
        <Link to="/admin/ayuda" className="producer-help">
          Ayuda <Glyph name="Help" />
        </Link>
      </header>
      <div className="producer-body">
        <aside className="producer-sidebar">
          <h2>Administración</h2>
          <nav aria-label="Administración">
            {Object.entries(sections).map(([key, title]) => (
              <NavLink
                key={key}
                end={!key}
                to={key ? '/admin/' + key : '/admin'}
              >
                {title}
              </NavLink>
            ))}
          </nav>
          <button
            className="producer-logout"
            onClick={async () => {

              if (!(await logout())) {
                return;
              }

              navigate('/acceso', { replace: true });
            }}
          >
            Cerrar Sesión <Glyph name="Signout" />
          </button>
        </aside>
        <main className="adm-main" id="contenido" key={pathname}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route
              path="productores"
              element={<Directory section="productores" />}
            />
            <Route path="pedidos" element={<Directory section="pedidos" />} />
            <Route
              path="productos"
              element={<Directory section="productos" />}
            />
            <Route path="productores/:id" element={<ProfilePage />} />
            <Route
              path="productores/:id/editar"
              element={<ProfilePage edit />}
            />
            <Route path="pedidos/:id" element={<OrderPage />} />
            <Route
              path="perfil"
              element={
                <>
                  <Heading title="Mi perfil" />
                  <h3>
                    {user.name} {user.lastName}
                  </h3>
                  <p>{user.email}</p>
                  <p>Administrador</p>
                </>
              }
            />
            <Route
              path="ayuda"
              element={
                <>
                  <Heading title="Ayuda" />
                  <h3>Productores</h3>
                  <p>
                    Abre Ver detalle y selecciona Más acciones para cambiar el
                    acceso al portal.
                  </p>
                  <h3>Pedidos</h3>
                  <p>
                    Abre un pedido para avanzar de etapa. El despacho se
                    habilita cuando todos los artículos estén preparados.
                  </p>
                  <a href="mailto:contacto@buenorigen.cl">
                    contacto@buenorigen.cl
                  </a>
                </>
              }
            />
            <Route path="*" element={<Navigate replace to="/admin" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
