import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getStatistics } from '../api/producer';
import { Remote } from './admin/shared';
import { clp } from './producer/productSchema';
import { useProducerId } from '../components/producer/useProducerId';

export function ProducerHome() {

  const id = useProducerId();
  const load = useCallback(
    (signal: AbortSignal) => getStatistics(id!, signal),
    [id],
  );

  if (!id) {
    return null;
  }

  return (
    <section className="shop-content">
      <h1 className="producer-title">Mi tienda</h1>
      <Remote key={id} load={load}>
        {(stats) => (
          <>
            <h2>Inventario</h2>
            <div className="shop-grid">
              <article>
                Productos registrados<strong>{stats.totalProducts}</strong>
                {stats.activeProducts} publicados · {stats.inactiveProducts}{' '}
                borradores
              </article>
              <article>
                Sin stock<strong>{stats.outOfStockProducts}</strong>
                <Link to="/productores/productos">Ver mis productos →</Link>
              </article>
            </div>
            <h2>Actividad del mes</h2>
            <div className="shop-grid">
              <article>
                Ventas netas<strong>{clp(stats.netSales)}</strong>
                {stats.netUnitsSold} unidades vendidas
              </article>
              <article>
                Artículos por preparar
                <strong>{stats.pendingPreparationItems}</strong>
                <Link to="/productores/ventas">Ver ventas →</Link>
              </article>
            </div>
            <h2>Huella verde</h2>
            <p>
              CO₂ evitado este mes · {stats.co2Avoided.toLocaleString('es-CL')}{' '}
              kg
            </p>
          </>
        )}
      </Remote>
    </section>
  );
}
