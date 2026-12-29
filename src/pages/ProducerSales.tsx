import { useCallback, useState } from 'react';
import { getOrders, getOrder, prepareItem } from '../api/producer';
import type { ShopDetail } from '../api/producer';
import { useProducerId } from '../components/producer/useProducerId';
import { Remote, Failure } from './admin/shared';
import { date, money } from './admin/format';
import { stages } from '../api/admin';
import { Link, useParams, Navigate } from 'react-router-dom';

export function ProducerSales() {

  const id = useProducerId();
  const { orderId } = useParams();
  const load = useCallback(
    (signal: AbortSignal) => getOrders(id!, signal),
    [id],
  );
  const detail = useCallback(
    (signal: AbortSignal) => getOrder(id!, Number(orderId), signal),
    [id, orderId],
  );

  if (!id) {
    return null;
  }

  if (orderId && !/^[1-9]\d*$/.test(orderId)) {
    return <Navigate replace to="/productores/ventas" />;
  }

  return (
    <section className="shop-content">
      <h1 className="producer-title">Ventas</h1>
      {orderId ? (
        <>
          <Link to="/productores/ventas">← Volver a ventas</Link>
          <Remote key={id + '-' + orderId} load={detail}>
            {(order) => <OrderDetail initial={order} producerId={id} />}
          </Remote>
        </>
      ) : (
        <Remote key={id} load={load}>
          {(orders) => orders.length ? (
              <div className="shop-grid">
                {orders.map((o) => (
                  <article key={o.id}>
                    Pedido #BO-{o.id} · {date(o.createdAt)}
                    <strong>{money(o.subtotal)}</strong>
                    <p>
                      {stages[o.status as keyof typeof stages] ?? o.status} ·{' '}
                      {o.preparedProducts} de {o.totalProducts} productos
                      preparados
                    </p>
                    <Link to={'/productores/ventas/' + o.id}>
                      Ver detalle →
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <p>Aún no hay pedidos para esta tienda.</p>
            )
          }
        </Remote>
      )}
    </section>
  );
}

function OrderDetail({ initial, producerId, }: { initial: ShopDetail; producerId: number; }) {

  const [order, setOrder] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  async function prepare(itemId: number) {

    setBusy(true);

    setError(null);

    try {
      const result = await prepareItem(producerId, order.id, itemId);

      if (!result.items.some((i) => i.id === itemId && i.isPrepared)) {
        throw new Error('El servidor no confirmó la preparación.');
      }

      setOrder(result);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2>Pedido #BO-{order.id}</h2>
      <p>
        {stages[order.status as keyof typeof stages] ?? order.status} ·{' '}
        {money(order.subtotal)}
      </p>
      {!!error && <Failure error={error} />}
      {order.items.map((item) => (
        <article key={item.id}>
          <h3>
            {item.quantity} × {item.productName}
          </h3>
          {item.isPrepared ? (
            'Preparado'
          ) : order.status === 'PREPARING' ? (
            <button
              className="producer-btn primary"
              disabled={busy}
              onClick={() => {

                if (window.confirm( '¿Confirmas que preparaste ' + item.productName + '?', )) {
                  void prepare(item.id);
                }
              }}
            >
              Marcar como preparado
            </button>
          ) : null}
        </article>
      ))}
    </>
  );
}
