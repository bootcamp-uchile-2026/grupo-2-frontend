import { Link } from 'react-router-dom';
import type { Order } from '../store/account';

export function OrderConfirmation({ order, registered, notify, }: { order: Order; registered: boolean; notify: (message: string) => void; }) {

  async function copyCode() {

    try {
      await navigator.clipboard.writeText(order.id);

      notify('Código copiado');
    } catch {
      notify('Puedes seleccionar y copiar el código de despacho');
    }
  }

  return (
    <section
      className="purchase-success"
      aria-labelledby="purchase-success-title"
    >
      <div className="final-confirmation-symbol">
        <img src="/img/final-figma/confirmation.svg" alt="" />
      </div>
      <h1 id="purchase-success-title">
        ¡Gracias por elegir
        <br className="confirmation-title-break" /> Buen Origen!
      </h1>
      <p className="purchase-success-message">
        Registramos tu solicitud con el correo{' '}
        <strong>{order.contact.email}</strong>.<br />
        Compra de demostración: no se realizan cobros ni se envían correos.
      </p>
      <p className="final-order-number">Pedido #{order.id}</p>
      <div className="confirmation-cards">
        <article>
          <h2>
            <img src="/img/final-figma/card.svg" alt="" /> Método de Pago
          </h2>
          <p>{order.payment}</p>
        </article>
        <article>
          <h2>
            <img src="/img/final-figma/location.svg" alt="" /> Dirección de
            entrega
          </h2>
          <p>{order.address}</p>
        </article>
        <article>
          <h2>
            <img src="/img/final-figma/truck.svg" alt="" /> Estado del pedido
          </h2>
          <p>
            {order.status || 'Pedido recibido'}
            <small>Fecha de entrega estimada: {order.delivery}</small>
          </p>
        </article>
      </div>
      <div className="final-confirmation-actions">
        <Link className="btn" to="/">
          Seguir comprando <img src="/img/home-figma/arrow-white.svg" alt="" />
        </Link>
        {registered && (
          <Link className="text-link" to={`/mi-cuenta/compras/${order.id}`}>
            Ver mis pedidos <img src="/img/final-figma/bag.svg" alt="" />
          </Link>
        )}
      </div>
      <details className="confirmation-details">
        <summary>Ver datos del pedido y Puntos Verdes</summary>
        <p className="shipment-number">
          <strong>Código de despacho:</strong>
          <code>{order.id}</code>
          <button
            className="copy-shipment"
            aria-label="Copiar código de despacho"
            onClick={copyCode}
          >
            ⧉
          </button>
        </p>
        <p>Sumaste {order.points} Puntos Verdes.</p>
      </details>
    </section>
  );
}
