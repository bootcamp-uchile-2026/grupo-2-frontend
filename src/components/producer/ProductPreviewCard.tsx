import { Icon } from './Icon';

/** Tarjeta con la información que verán los clientes en la tienda. */
export function ProductPreviewCard({ name, description, image, tags, co2Avoided, price, }: { name: string; description: string; image?: string; tags: string[]; co2Avoided: number; price: number; }) {

  const greenPoints = Math.round(co2Avoided * 100);

  return (
    <article className="product-preview-card">
      <div className="product-preview-image">
        {image ? <img src={image} alt={name} /> : <Icon name="bag" size={48} />}
      </div>
      <div className="product-preview-body">
        <h3>{name}</h3>
        {description && (
          <p className="product-preview-description">
            {description.length > 90
              ? description.slice(0, 90).trimEnd() + '…'
              : description}
          </p>
        )}
        {tags.length > 0 && (
          <ul className="product-preview-tags">
            {tags.map((tag) => (
              <li key={tag}>
                <Icon name="leaf" size={12} />
                {tag}
              </li>
            ))}
          </ul>
        )}
        {co2Avoided > 0 && (
          <p className="product-preview-footprint">
            {co2Avoided.toLocaleString('es-CL', { maximumFractionDigits: 4 })}{' '}
            kg CO2 ahorrados · +{greenPoints} Puntos Verdes
          </p>
        )}
        <strong>{'$' + price.toLocaleString('es-CL')}</strong>
      </div>
    </article>
  );
}
