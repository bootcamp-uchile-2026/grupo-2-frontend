import { Icon } from './Icon';

/** Campo numérico de stock con botones para restar y sumar unidades. */
export function StockStepper({ id, value, onChange, invalid, describedBy, max = 99999, }: { id: string; value: number; onChange: (value: number) => void; invalid?: boolean; describedBy?: string; max?: number; }) {

  const set = (next: number) => onChange(Math.min(max, Math.max(0, next)));

  return (
    <div className={'stock-stepper' + (invalid ? ' invalid' : '')}>
      <button
        type="button"
        aria-label="Restar una unidad"
        onClick={() => set(value - 1)}
        disabled={value <= 0}
      >
        <Icon name="minus" size={16} />
      </button>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => set(Number(event.target.value.replace(/\D/g, '')) || 0)
        }
      />
      <button
        type="button"
        aria-label="Sumar una unidad"
        onClick={() => set(value + 1)}
        disabled={value >= max}
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
