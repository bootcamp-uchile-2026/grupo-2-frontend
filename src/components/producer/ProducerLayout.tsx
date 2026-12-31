import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '../../store/account';
import { Icon } from './Icon';
import { useProducerId } from './useProducerId';
import '../../pages/producer/Producer.css';

const sections = [
  ['/productores', 'Inicio'],
  ['/productores/productos', 'Mis productos'],
  ['/productores/ventas', 'Ventas'],
  ['/productores/marketing', 'Marketing'],
  ['/productores/perfil', 'Mi perfil'],
] as const;

/** Estructura del portal de productores: barra superior, menú «Mi Tienda» y contenido. */
export function ProducerLayout() {

  const { user, logout } = useAccount();
  const location = useLocation();
  const navigate = useNavigate();
  const producerId = useProducerId();
  const loginPath =
    '/acceso?continuar=' + encodeURIComponent(location.pathname);

  useEffect(() => {

    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="producer-portal">
      <header className="producer-topbar">
        <Link
          to="/"
          className="producer-brand"
          aria-label="Buen Origen, ir a la tienda"
        >
          <img src="/img/hito3/logo-white.png" alt="Buen Origen" />
        </Link>
        <span className="producer-portal-name">Portal de productores</span>
        <span className="producer-greeting">
          ¡Hola {user?.name || 'productor'}!
        </span>
        <Link to="/productores/ayuda" className="producer-help">
          Ayuda <Icon name="help" />
        </Link>
      </header>
      <div className="producer-body">
        <aside className="producer-sidebar">
          <h2>Mi Tienda</h2>
          <nav aria-label="Mi Tienda">
            {sections.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/productores'}
                className={({ isActive }) => isActive ||
                  (to === '/productores/productos' &&
                    location.pathname.startsWith(to))
                    ? 'active'
                    : undefined
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            className="producer-logout"
            onClick={async () => {

              if (!(await logout())) {
                return;
              }

              navigate('/acceso');
            }}
          >
            Cerrar Sesión <Icon name="logout" />
          </button>
        </aside>
        <main className="producer-main" id="contenido">
          {producerId === null ? (
            <section className="producer-placeholder">
              <h1 className="producer-title">Ingresa como productor</h1>
              <p>
                {user
                  ? 'Tu cuenta no administra una tienda. Ingresa con una cuenta de productor para gestionar tus productos.'
                  : 'Inicia sesión con tu cuenta de productor para gestionar tus productos.'}
              </p>
              <Link
                className="producer-btn primary"
                to={loginPath}
                onClick={async (event) => {

                  if (user) {
                    event.preventDefault();

                    if (await logout()) {
                      navigate(loginPath);
                    }
                  }
                }}
              >
                {user ? 'Cambiar de cuenta' : 'Iniciar sesión'}
              </Link>
            </section>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}

/** Sección del portal que aún no tiene pantalla propia. */
export function ProducerPlaceholder({ title }: { title: string }) {

  return (
    <section className="producer-placeholder">
      <h1 className="producer-title">{title}</h1>
      <p>Esta sección del portal estará disponible pronto.</p>
    </section>
  );
}
