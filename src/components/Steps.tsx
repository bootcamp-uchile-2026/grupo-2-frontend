export function Steps({ active }: { active: number }) {

  const items = [
    ['Carrito', 'step-cart.svg', 'step-cart.svg'],
    ['Envío y pago', 'step-payment.svg', 'step-payment-pending.svg'],
    ['Confirmación', 'step-confirm.svg', 'step-confirm-pending.svg'],
  ];

  return (
    <div className="steps final-steps" aria-label="Etapas de compra">
      {items.map(([text, currentIcon, pendingIcon], i) => (
        <div
          key={text}
          className={`step${active === i ? ' active' : ''}${i < active ? ' complete' : ''}`}
          aria-current={active === i ? 'step' : undefined}
        >
          <i>
            <img
              src={`/img/final-figma/${i <= active ? currentIcon : pendingIcon}`}
              alt=""
            />
          </i>
          <span>{text}</span>
        </div>
      ))}
    </div>
  );
}
