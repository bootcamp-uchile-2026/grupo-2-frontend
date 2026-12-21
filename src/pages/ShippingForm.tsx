import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { shippingSchema } from './shippingSchema';
import type { ShippingData } from './shippingSchema';

export function ShippingForm({ confirm, noNumber, setNoNumber, }: { confirm: (event: FormEvent<HTMLFormElement>, data: ShippingData) => void; noNumber: boolean; setNoNumber: (value: boolean) => void; }) {

  const [identificationOpen, setIdentificationOpen] = useState(true);
  const [shippingOpen, setShippingOpen] = useState(true);
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const touched = useRef(new Set<string>());

  function validateField(event: FormEvent<HTMLFormElement>) {

    const field = event.target;

    if (!( field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement )) {
      return;
    }

    const isNoNumber = field.id === 'no-street-number';
    const name = isNoNumber ? 'number' : field.name;

    if (!name) {
      return;
    }

    touched.current.add(name);

    const data = new FormData(event.currentTarget);
    const result = shippingSchema.safeParse({
      ...Object.fromEntries(data),
      number: data.get('number') ?? '',
      noNumber:
        isNoNumber && field instanceof HTMLInputElement
          ? field.checked
          : noNumber,
    });
    const next: Record<string, string> = {};

    if (!result.success) {
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);

        if (touched.current.has(key)) {
          next[key] ??= issue.message;
        }
      }
    }

    setErrors(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const result = shippingSchema.safeParse({
      ...Object.fromEntries(data),
      number: data.get('number') ?? '',
      noNumber,
    });

    if (!result.success) {
      const next: Record<string, string> = {};

      for (const issue of result.error.issues) {
        const field = String(issue.path[0]);

        next[field] ??= issue.message;

        touched.current.add(field);
      }

      setErrors(next);

      setIdentificationOpen(true);

      setShippingOpen(true);

      requestAnimationFrame(() => {

        const field = formRef.current?.elements.namedItem(Object.keys(next)[0]);

        if (field instanceof HTMLElement) {
          field.focus();
        }
      });

      return;
    }

    setErrors({});

    confirm(event, result.data);
  }

  function fieldError(name: string) {

    return errors[name] ? (
      <span className="form-error" id={name + '-error'} role="alert">
        {errors[name]}
      </span>
    ) : null;
  }

  return (
    <form
      ref={formRef}
      className="checkout-form"
      id="checkout-form"
      noValidate
      autoComplete="off"
      onSubmit={submit}
      onChange={validateField}
      onBlur={validateField}
    >
      <section className="checkout-form-panel" data-section="identification">
        <h2>
          <button
            type="button"
            className="checkout-section-toggle"
            aria-expanded={identificationOpen}
            aria-controls="identification-fields"
            onClick={() => setIdentificationOpen(!identificationOpen)}
          >
            <img src="/img/final-figma/user.svg" alt="" /> Identificación
            <svg
              className="checkout-chevron"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </h2>
        <div
          className="form-grid"
          id="identification-fields"
          hidden={!identificationOpen}
        >
          <label>
            <span className="checkout-field-label">Nombre</span>
            <input
              name="firstName"
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={
                errors.firstName ? 'firstName-error' : undefined
              }
              placeholder="Nombre*"
              required
              autoComplete="off"
            />
            {fieldError('firstName')}
          </label>
          <label>
            <span className="checkout-field-label">Apellido</span>
            <input
              name="lastName"
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? 'lastName-error' : undefined}
              placeholder="Apellido*"
              required
              autoComplete="off"
            />
            {fieldError('lastName')}
          </label>
          <label className="wide">
            <span className="checkout-field-label">Correo electrónico</span>
            <input
              name="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              placeholder="Correo electrónico*"
              type="email"
              required
              autoComplete="off"
            />
            {fieldError('email')}
          </label>
          <label>
            <span className="checkout-field-label">RUT</span>
            <input
              name="rut"
              aria-invalid={Boolean(errors.rut)}
              aria-describedby={errors.rut ? 'rut-error' : undefined}
              placeholder="RUT*"
              required
              autoComplete="off"
            />
            {fieldError('rut')}
          </label>
          <label>
            <span className="checkout-field-label">Teléfono</span>
            <input
              name="phone"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'phone-error' : undefined}
              placeholder="Teléfono*"
              type="tel"
              required
              autoComplete="off"
            />
            {fieldError('phone')}
          </label>
        </div>
      </section>
      <section className="checkout-form-panel" data-section="shipping">
        <h2>
          <button
            type="button"
            className="checkout-section-toggle"
            aria-expanded={shippingOpen}
            aria-controls="shipping-fields"
            onClick={() => setShippingOpen(!shippingOpen)}
          >
            <img src="/img/final-figma/truck.svg" alt="" /> Datos de envío
            <svg
              className="checkout-chevron"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </h2>
        <div className="form-grid" id="shipping-fields" hidden={!shippingOpen}>
          <label>
            Región
            <select aria-label="Región" defaultValue="Metropolitana">
              <option value="Metropolitana">Región Metropolitana</option>
            </select>
          </label>
          <label>
            <span className="checkout-field-label">Comuna</span>
            <select
              name="commune"
              aria-invalid={Boolean(errors.commune)}
              aria-describedby={errors.commune ? 'commune-error' : undefined}
              required
            >
              <option value="">Comuna*</option>
              <option>Cerrillos</option>
              <option>Cerro Navia</option>
              <option>Conchalí</option>
              <option>El Bosque</option>
              <option>Estación Central</option>
              <option>Huechuraba</option>
              <option>Independencia</option>
              <option>La Cisterna</option>
              <option>La Florida</option>
              <option>La Granja</option>
              <option>La Pintana</option>
              <option>La Reina</option>
              <option>Las Condes</option>
              <option>Lo Barnechea</option>
              <option>Lo Espejo</option>
              <option>Lo Prado</option>
              <option>Macul</option>
              <option>Maipú</option>
              <option>Ñuñoa</option>
              <option>Pedro Aguirre Cerda</option>
              <option>Peñalolén</option>
              <option>Providencia</option>
              <option>Pudahuel</option>
              <option>Puente Alto</option>
              <option>Quilicura</option>
              <option>Quinta Normal</option>
              <option>Recoleta</option>
              <option>Renca</option>
              <option>San Bernardo</option>
              <option>San Joaquín</option>
              <option>San Miguel</option>
              <option>San Ramón</option>
              <option>Santiago</option>
              <option>Vitacura</option>
            </select>
            {fieldError('commune')}
          </label>
          <label>
            <span className="checkout-field-label">Calle</span>
            <input
              name="street"
              aria-invalid={Boolean(errors.street)}
              aria-describedby={errors.street ? 'street-error' : undefined}
              placeholder="Calle*"
              required
              autoComplete="address-line1"
            />
            {fieldError('street')}
          </label>
          <label>
            <span className="checkout-field-label">Número</span>
            <input
              name="number"
              aria-invalid={Boolean(errors.number)}
              aria-describedby={errors.number ? 'number-error' : undefined}
              placeholder="Número*"
              id="street-number"
              required={!noNumber}
              disabled={noNumber}
            />
            {fieldError('number')}
          </label>
          <label className="no-number">
            <input
              id="no-street-number"
              type="checkbox"
              checked={noNumber}
              onChange={(e) => setNoNumber(e.target.checked)}
            />{' '}
            Calle sin número
          </label>
          <label>
            <span className="checkout-field-label">
              Depto/ofic/casa (opcional)
            </span>
            <input
              name="unit"
              aria-invalid={Boolean(errors.unit)}
              aria-describedby={errors.unit ? 'unit-error' : undefined}
              placeholder="Depto/ofic/casa (opcional)"
              autoComplete="address-line2"
            />
            {fieldError('unit')}
          </label>
          <label>
            <span className="checkout-field-label">
              Código postal (opcional)
            </span>
            <input
              name="postalCode"
              aria-invalid={Boolean(errors.postalCode)}
              aria-describedby={
                errors.postalCode ? 'postalCode-error' : undefined
              }
              placeholder="Código postal (opcional)"
              autoComplete="postal-code"
            />
            {fieldError('postalCode')}
          </label>
          <label className="wide">
            <span className="checkout-field-label">
              Indicaciones para la entrega (opcional)
            </span>
            <textarea
              name="instructions"
              aria-invalid={Boolean(errors.instructions)}
              aria-describedby={
                errors.instructions ? 'instructions-error' : undefined
              }
              rows={5}
              placeholder="Indicaciones para la entrega (opcional)"
            ></textarea>
            {fieldError('instructions')}
          </label>
        </div>
      </section>
    </form>
  );
}
