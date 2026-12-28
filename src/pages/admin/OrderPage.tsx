import { date, money } from './format';
import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { changeStatus, purchase, stages, nextStep, isReady } from '../../api/admin';
import type { Purchase } from '../../api/admin';
import { Modal } from '../../components/Modal';
import { Failure, Glyph, Heading, Remote, Table } from './shared';

const paymentLabels: Record<string, string> = {
  PAID: 'Confirmado',
  PENDING: 'Pendiente',
  FAILED: 'Fallido',
  REFUNDED: 'Reembolsado',
  PARTIALLY_REFUNDED: 'Reembolso parcial',
};

export function OrderPage() {

  const id = Number(useParams().id);
  const load = useCallback((signal: AbortSignal) => purchase(id, signal), [id]);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return <Navigate replace to="/admin/pedidos" />;
  }

  return <Remote load={load}>{(order) => <Detail order={order} />}</Remote>;
}

function Detail({ order }: { order: Purchase }) {

  const [o, setOrder] = useState(order);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const step = nextStep(o);
  const address = o.shippingAddress;
  const current = isReady(o) ? 'Listo para despacho' : stages[o.status];
  const steps = [
    'Recibido',
    'En preparación',
    'Listo para despacho',
    'Despachado',
    'Entregado',
  ];

  async function advance() {

    if (!step || busy) {
      return;
    }

    setBusy(true);

    setError(null);

    try {
      setOrder(await changeStatus(o.id, step[0]));

      setOpen(false);

      setSaved(true);
    } catch (reason) {
      setError(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link to="/admin/pedidos">
        Volver a pedidos <Glyph name="Undo" />
      </Link>
      {step && (
        <button
          className="adm-primary adm-next"
          onClick={() => {

            setError(null);

            setOpen(true);
          }}
        >
          {step[1]} <Glyph name="CaretRight" />
        </button>
      )}
      <Heading
        title={'Pedido #BO-' + o.id}
        subtitle={'Compra del ' + date(o.createdAt)}
      />
      {steps.includes(current) && (
        <ol className="adm-progress">
          {steps.map((s, i) => (
            <li key={s} aria-current={s === current ? 'step' : undefined}>
              <b>{i < steps.indexOf(current) ? '✓' : i + 1}</b>
              {s}
            </li>
          ))}
        </ol>
      )}
      {saved && <p role="status">Estado actualizado correctamente</p>}
      <div className="adm-panels">
        <article>
          <h3>Información de la compra</h3>
          <dl>
            <dt>Destinatario</dt>
            <dd>{address?.recipientName || 'Cliente ' + o.customerId}</dd>
            <dt>Pago</dt>
            <dd>
              {o.paymentMethod === 'BANK_TRANSFER'
                ? 'Transferencia'
                : 'Tarjeta'}{' '}
              · {paymentLabels[o.paymentStatus] ?? o.paymentStatus}
            </dd>
            <dt>Total</dt>
            <dd>{money(o.total)} CLP</dd>
          </dl>
        </article>
        <article>
          <h3>Entrega</h3>
          <dl>
            <dt>Dirección de despacho</dt>
            <dd>
              {address
                ? [
                    address.street + ' ' + address.streetNumber,
                    address.apartment,
                    address.commune,
                    address.region,
                  ]
                    .filter(Boolean)
                    .join(', ')
                : 'Sin dirección'}
            </dd>
          </dl>
        </article>
      </div>
      <h3>Productos asociados</h3>
      <Table headers={['Pedido', 'Cantidad', 'Precio unitario', 'Subtotal']}>
        {o.items.map((i) => (
          <tr key={i.id}>
            <td>
              {i.productName}
              <small>Producto #{i.productId}</small>
            </td>
            <td>{i.quantity}</td>
            <td>{money(i.unitPrice)}</td>
            <td>{money(i.subtotal)}</td>
          </tr>
        ))}
      </Table>
      <div className="adm-fields">
        <p className="adm-note">
          Estado actual: {current}.{' '}
          {o.status === 'PREPARING' && !step
            ? 'Falta preparar artículos. Vuelve a abrir el pedido para actualizarlo.'
            : ''}
        </p>
        <div>
          Subtotal de productos · {money(o.subtotal)}
          <br />
          Costo de despacho · {money(o.shippingCost)}
          {o.greenPointsRedeemed > 0 && (
            <p>Puntos canjeados · {o.greenPointsRedeemed}</p>
          )}
          <hr />
          Total a pagar · {money(o.total)}
        </div>
      </div>
      {open && step && (
        <Modal
          title={step[1]}
          onClose={() => {

            if (!busy) {
              setOpen(false);
            }
          }}
        >
          <p>
            ¿Cambiar el pedido #BO-{o.id} a «{stages[step[0]]}»?
          </p>
          {!!error && <Failure error={error} />}
          <div className="adm-actions">
            <button disabled={busy} onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button disabled={busy} className="adm-primary" onClick={advance}>
              Confirmar
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
