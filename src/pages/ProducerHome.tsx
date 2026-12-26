
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllProducts } from '../api/client';
import { useAccount } from '../store/account';

type Product = {
  id: number | string;
  name: string;
  price: number;
  stock: number;
  available: boolean;
};

export function ProducerHome() {
  const { user } = useAccount();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      if (!user?.producerId) {
        setLoading(false);
        return;
      }

      try {
        const result = await getAllProducts({
          producerId: user.producerId,
        });

        if (active) {
          setProducts(result as Product[]);
        }
      } catch {
        if (active) {
          setError('No pudimos cargar el resumen de tu tienda.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, [user?.producerId]);

  const activeProducts = products.filter(
    (product) => product.available && product.stock > 0
  ).length;

  return (
    <section className="producer-home">
      <header className="producer-home-welcome">
        <h1>Hola {user?.name || 'productor/a'},</h1>
        <p>este es el resumen de tu tienda.</p>
      </header>

      {loading && (
        <p className="producer-home-message">
          Cargando información de tu tienda...
        </p>
      )}

      {error && (
        <p className="producer-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <section className="producer-home-summary">
            <article className="producer-summary-card">
              <span>Productos Activos</span>
              <strong>{activeProducts}</strong>
            </article>

            <article className="producer-summary-card">
              <span>Borradores</span>
              <strong>—</strong>
              <small>Pendiente de conexión</small>
            </article>

            <article className="producer-summary-card">
              <span>Pedidos Pendientes</span>
              <strong>—</strong>
              <small>Pendiente de conexión</small>
            </article>
          </section>

          <section className="producer-catalog-banner">
            <div>
              <h2>Tu catálogo, siempre al día</h2>
              <p>
                Agrega productos o actualiza los que ya tienes.
              </p>
              <Link
                to="/productor/productos"
                className="producer-catalog-button"
              >
                Ir a mis productos
              </Link>
            </div>
          </section>

          <section className="producer-green-footprint">
            <h3>Tu huella verde</h3>
            <p>
              Tu impacto ambiental se mostrará aquí cuando tengamos
              los datos de sostenibilidad de tus productos.
            </p>
          </section>
        </>
      )}
    </section>
  );
}
