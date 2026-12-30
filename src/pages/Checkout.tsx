import { GreenFootprint } from '../components/GreenFootprint';
import { hitoAsset } from '../data/hito3';
import { OrderConfirmation } from '../components/OrderConfirmation';
import { ProductImage } from '../components/ProductImage';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { cartFootprint, selectCartSubtotal, selectCartTotal, useCart } from '../store/cart';
import { useAccount } from '../store/account';
import type { Order } from '../store/account';
import { money, productLabels } from '../data/products';
import { Steps } from '../components/Steps';
import { ShippingForm } from './ShippingForm';
import type { ShippingData } from './shippingSchema';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import './Checkout.css';

function estimatedDelivery() {

  const date = new Date();
  let days = 0;

  while (days < 5) {
    date.setDate(date.getDate() + 1);

    if (date.getDay() !== 0 && date.getDay() !== 6) {
      days++;
    }
  }

  return date.toLocaleDateString('es-CL', {
    timeZone: 'America/Santiago',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function Checkout() {

  const cart = useCart((state) => state.cart);
  const setCart = useCart((state) => state.setCart);
  const total = useCart(selectCartTotal);
  const subtotal = useCart(selectCartSubtotal);
  const notify = useCart((state) => state.notify);
  const { user, placeOrder } = useAccount();
  const [noNumber, setNoNumber] = useState(false);
  const [shipment, setShipment] = useState('');
  const [payment, setPayment] = useState('');
  const [pending, setPending] = useState<Order | null>(null);
  const [paymentError, setPaymentError] = useState('');
  const [decline, setDecline] = useState(false);
  const [completed, setCompleted] = useState<Order | null>(null);
  const earnedPoints = cartFootprint(cart).points;
  const [couponMessage, setCouponMessage] = useState('');
  const [pointsOpen, setPointsOpen] = useState(false);
  const [pointsDraft, setPointsDraft] = useState('');
  const [redeemed, setRedeemed] = useState(0);
  const maxPoints = Math.min(user?.points ?? 0, total);
  const appliedPoints =
    payment === 'Puntos Verdes' ? maxPoints : Math.min(redeemed, maxPoints);
  const payable = total - appliedPoints;

  function confirm(event: FormEvent<HTMLFormElement>, data: ShippingData) {

    event.preventDefault();

    if (!cart.length) {
      notify('Tu carrito está vacío');

      return;
    }

    if (cart.some( (item) => item.size === 'Por elegir' || item.color === 'Por elegir', )) {
      notify('Elige talla y color en el carrito antes de continuar');

      return;
    }

    if (!payment && appliedPoints !== total) {
      setPaymentError('Selecciona un método de pago para continuar.');

      return;
    }

    if (payment === 'Puntos Verdes' && (!user || user.points < total)) {
      setPaymentError(
        'No tienes suficientes Puntos Verdes para pagar esta compra. Elige otro método de pago.',
      );

      return;
    }

    const address = `${data.street} ${noNumber ? 's/n' : data.number}${data.unit ? ', ' + data.unit : ''}, ${data.commune}`;

    setPending({
      id: crypto.randomUUID(),
      owner: user?.id || null,
      date: new Date().toISOString(),
      items: cart.map((item) => ({ ...item })),
      total: payable,
      points: earnedPoints,
      redeemedPoints: payment === 'Puntos Verdes' ? total : appliedPoints,
      payment: payable === 0 ? 'Puntos Verdes' : payment,
      address,
      delivery: estimatedDelivery(),
      status: 'Pedido recibido',
      contact: {
        name: `${data.firstName} ${data.lastName}`,
        email: String(data.email),
      },
    });
  }

  function pay() {

    if (!pending) {
      return;
    }

    if (decline) {
      setPending(null);

      setPaymentError(
        'No pudimos procesar tu pago. Tu carrito se conserva: prueba nuevamente o elige otro método.',
      );

      return;
    }

    placeOrder(pending);

    setCompleted(pending);

    setShipment(pending.id);

    setCart([]);

    setPending(null);
  }

  if (!cart.length && !shipment) {
    return (
      <main className="checkout-page">
        <Steps active={1} />
        <EmptyState
          title="Tu carrito está vacío"
          description="Agrega un producto antes de continuar con el pago."
        />
      </main>
    );
  }

  return (
    <div
      className={
        shipment ? 'checkout-flow checkout-flow-confirmed' : 'checkout-flow'
      }
    >
      <Steps active={shipment ? 2 : 1} />
      <main className="checkout-page">
        {shipment ? (
          completed && (
            <OrderConfirmation
              order={completed}
              registered={Boolean(user)}
              notify={notify}
            />
          )
        ) : (
          <>
            <h1>Envío y pago</h1>
            <p className="purchase-subtitle">
              Completa tus datos, elige el método de pago, y finaliza tu compra.
            </p>
            <div className="final-purchase-grid">
              <div className="checkout-main-column">
                <ShippingForm
                  confirm={confirm}
                  noNumber={noNumber}
                  setNoNumber={setNoNumber}
                />

                <section className="checkout-payment">
                  <div className="payment-method-panel">
                    <h2>
                      <img src="/img/final-figma/card.svg" alt="" /> Pago
                    </h2>
                    <p>Selecciona la forma de pago que quieras.</p>
                    <div className="payment-options">
                      {[
                        [
                          'Webpay',
                          'webpay',
                          'Paga con tus tarjetas de débito o crédito.',
                        ],
                        [
                          'PayPal',
                          'paypal',
                          'Paga de forma segura con tu cuenta PayPal.',
                        ],
                        [
                          'Puntos Verdes',
                          'points',
                          'Usa tus puntos verdes para pagar tu compra.',
                        ],
                      ].map(([method, logo, description]) => (
                        <label key={method}>
                          <img
                            src={`/img/final-figma/payment-${logo}.png`}
                            alt=""
                          />
                          <span>
                            <strong>{method}</strong>
                            <small>{description}</small>
                          </span>
                          <input
                            type="radio"
                            name="pay"
                            value={method}
                            checked={payment === method}
                            onChange={() => setPayment(method)}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="points-redemption">
                      <label>
                        <input
                          type="checkbox"
                          checked={pointsOpen && payment !== 'Puntos Verdes'}
                          disabled={payment === 'Puntos Verdes'}
                          onChange={(event) => {

                            setPointsOpen(event.target.checked);

                            if (!event.target.checked) {
                              setRedeemed(0);
                            }
                          }}
                        />{' '}
                        ¿Quieres combinar tu medio de pago con canje de tus
                        puntos?
                      </label>
                      {pointsOpen && payment !== 'Puntos Verdes' && (
                        <div className="points-box">
                          <h3>Canjea tus Puntos Verdes</h3>
                          <p className="points-balance">
                            Tu saldo disponible{' '}
                            <strong>
                              {(user?.points ?? 0).toLocaleString('es-CL')}{' '}
                              puntos
                            </strong>
                          </p>
                          <label htmlFor="points-amount">
                            ¿Cuántos puntos quieres utilizar?
                          </label>
                          <div className="points-controls">
                            <input
                              id="points-amount"
                              type="number"
                              min="0"
                              max={maxPoints}
                              step="1"
                              value={pointsDraft}
                              onChange={(event) => setPointsDraft(event.target.value)
                              }
                            />
                            <button
                              type="button"
                              className="btn secondary"
                              onClick={() => setPointsDraft(String(maxPoints))}
                            >
                              Usar máximo
                            </button>
                          </div>
                          <small>
                            Máximo permitido en esta compra: {maxPoints} puntos.
                          </small>
                          <button
                            className="btn"
                            type="button"
                            disabled={
                              !user ||
                              !Number.isInteger(Number(pointsDraft)) ||
                              Number(pointsDraft) <= 0 ||
                              Number(pointsDraft) > maxPoints
                            }
                            onClick={() => setRedeemed(Number(pointsDraft))}
                          >
                            Canjear puntos
                          </button>
                          {appliedPoints > 0 && (
                            <p role="status">
                              {appliedPoints} puntos aplicados{' '}
                              <button
                                type="button"
                                className="text-link"
                                onClick={() => setRedeemed(0)}
                              >
                                Quitar
                              </button>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <details className="demo-details">
                    <summary>Probar un error de pago</summary>
                    <label>
                      <input
                        type="checkbox"
                        checked={decline}
                        onChange={(e) => setDecline(e.target.checked)}
                      />{' '}
                      Simular un pago rechazado
                    </label>
                  </details>
                </section>
              </div>
              <aside className="final-purchase-sidebar">
                <section className="checkout-summary">
                  <h2>
                    <img src="/img/final-figma/cart.svg" alt="" /> Tu pedido
                  </h2>
                  <section className="checkout-items">
                    {cart.map((item, i) => (
                      <div className="order-item" key={i}>
                        <ProductImage
                          name={item.name}
                          category={item.category}
                          productId={item.productId}
                          fileId={item.fileId}
                          source={
                            !item.productId && item.name === 'Polerón Montana'
                              ? hitoAsset('montana-cart.png')
                              : undefined
                          }
                        />
                        <div>
                          <h3>{item.name}</h3>
                          <p>
                            {item.size !== 'Única' && (
                              <>
                                {productLabels(item).size} {item.size} ·{' '}
                              </>
                            )}
                            {item.qty} {item.qty === 1 ? 'Unidad' : 'Unidades'}
                          </p>
                          <strong>{money(item.price * item.qty)}</strong>
                        </div>
                      </div>
                    ))}
                  </section>

                  <div className="checkout-coupon">
                    <label htmlFor="checkout-coupon">Cupón de descuento</label>
                    <div>
                      <img src="/img/final-figma/ticket.svg" alt="" />
                      <input
                        id="checkout-coupon"
                        placeholder="Ingresa tu cupón"
                        onChange={() => setCouponMessage('')}
                        onBlur={(event) => {

                          if (event.target.value.trim()) {
                            setCouponMessage(
                              'No hay un cupón válido para esta compra.',
                            );
                          }
                        }}
                      />
                      <button
                        className="btn secondary"
                        type="button"
                        onClick={() => setCouponMessage(
                            'No hay un cupón válido para esta compra.',
                          )
                        }
                      >
                        Aplicar
                      </button>
                    </div>
                    {couponMessage && <p role="status">{couponMessage}</p>}
                  </div>

                  <div className="summary-row">
                    <span>Subtotal</span>
                    <strong>{money(subtotal)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Descuentos</span>
                    <span>−{money(subtotal - total)}</span>
                  </div>
                  {appliedPoints > 0 && (
                    <div className="summary-row">
                      <span>Canje Puntos Verdes</span>
                      <strong>−{money(appliedPoints)}</strong>
                    </div>
                  )}
                  <div className="summary-row">
                    <span>Envío</span>
                    <span>Sin costo en demostración</span>
                  </div>
                  <div className="summary-row summary-total">
                    <span>Total</span>
                    <strong>{money(payable)}</strong>
                  </div>
                  <button
                    className="btn confirm-order"
                    type="submit"
                    form="checkout-form"
                  >
                    Completar compra{' '}
                    <img src="/img/home-figma/arrow-white.svg" alt="" />
                  </button>
                  <p className="safe-purchase">
                    <img src="/img/final-figma/lock.svg" alt="" /> Compra segura
                  </p>
                </section>
                <GreenFootprint items={cart} compact />
                <Link className="text-link final-continue" to="/carrito">
                  Volver al carrito{' '}
                  <img src="/img/final-figma/undo.svg" alt="" />
                </Link>
              </aside>
            </div>
          </>
        )}
        {pending && (
          <Modal
            title="Por favor, confirma tus datos antes de continuar"
            onClose={() => setPending(null)}
          >
            <div className="confirmation-grid">
              <section>
                <h3>Método de pago</h3>
                <p>{pending.payment}</p>
              </section>
              <section>
                <h3>Dirección</h3>
                <p>{pending.address}</p>
              </section>
              <section>
                <h3>Fecha de entrega</h3>
                <p>{pending.delivery}</p>
                <small>Fecha estimada</small>
              </section>
            </div>
            <p>
              {pending.contact.name} · {pending.contact.email}
            </p>
            <p>
              Total: <strong>{money(pending.total)}</strong>
            </p>
            <p className="demo-notice">
              Compra de demostración. No se realizará ningún cobro.
            </p>
            <div className="modal-actions">
              <button className="btn outline" onClick={() => setPending(null)}>
                Editar datos
              </button>
              <button className="btn" onClick={pay}>
                Confirmar
              </button>
            </div>
          </Modal>
        )}
        {paymentError && (
          <Modal
            title="Error de método de pago"
            onClose={() => setPaymentError('')}
          >
            <p role="alert">{paymentError}</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setPaymentError('')}>
                Revisar método de pago
              </button>
              <Link className="btn outline" to="/carrito">
                Volver al carrito
              </Link>
            </div>
          </Modal>
        )}
      </main>
    </div>
  );
}
