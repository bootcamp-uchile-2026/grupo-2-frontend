import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAccount } from '../store/account';
import { ProducerHome } from './ProducerHome';
import { ProducerProducts } from './ProducerProducts';
import { ProducerProductForm } from './ProducerProductForm';
import { ProducerProfile } from './ProducerProfile';
import { ProducerSales } from './ProducerSales';
import './producer.css';

const navigation = [
  { label: 'Inicio', to: '/productor' },
  { label: 'Mis productos', to: '/productor/productos' },
  { label: 'Ventas', to: '/productor/ventas' },
  { label: 'Marketing', to: '/productor/marketing' },
  { label: 'Mi perfil', to: '/productor/perfil' },
];

export function ProducerPortal() {

  const location = useLocation();
  const { user, logout } = useAccount();

  const currentPath = location.pathname.replace(/\/+$/, '') || '/productor';

  const isNewProduct = currentPath === '/productor/productos/nuevo';

  const isEditProduct = /^\/productor\/productos\/\d+\/editar$/.test(
    currentPath,
  );

  const isProducts = currentPath === '/productor/productos';

  const isProfile = currentPath === '/productor/perfil';

  const isSales = currentPath === '/productor/ventas';

  const isHome = currentPath === '/productor';

  if (user?.role !== 'PRODUCER' || !user.producerId) {
    return (
      <Navigate
        to={
          user
            ? '/productores'
            : '/acceso?continuar=' + encodeURIComponent(currentPath)
        }
        replace
      />
    );
  }

  return (
    <div className="producer-portal producer-portal-alternativo">
      <header className="producer-topbar">
        <Link className="producer-brand" to="/productor">
          <span className="producer-brand-mark">✿</span>
          <span>
            Buen
            <br />
            Origen
          </span>
        </Link>

        <span className="producer-topbar-label">Portal de productores</span>

        <div className="producer-topbar-actions">
          <span>¡Hola {user?.name || 'productor'}!</span>

          <button
            type="button"
            className="producer-help"
            onClick={() => window.alert('Contacta al equipo de soporte de Buen Origen.')
            }
          >
            Ayuda ⓘ
          </button>
        </div>
      </header>

      <aside className="producer-sidebar">
        <h2>Mi Tienda</h2>

        <nav>
          {navigation.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={currentPath === item.to ? 'active' : ''}
              aria-current={currentPath === item.to ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <button className="producer-logout" type="button" onClick={logout}>
          Cerrar sesión ↪
        </button>
      </aside>

      <main className="producer-main">
        {isNewProduct || isEditProduct ? (
          <ProducerProductForm />
        ) : isProducts ? (
          <ProducerProducts />
        ) : isProfile ? (
          <ProducerProfile />
        ) : isSales ? (
          <ProducerSales />
        ) : isHome ? (
          <ProducerHome />
        ) : (
          <section className="producer-empty-state">
            <h2>Sección en preparación</h2>
            <p>Estamos trabajando en esta funcionalidad.</p>

            <Link to="/productor" className="producer-primary-button">
              Volver al inicio
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}
