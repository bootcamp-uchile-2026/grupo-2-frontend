import { Icon } from './Icon';
import { maxProductImages } from './productImages';
import type { EditorImage } from './productImages';

/** Columna de imágenes del formulario: principal, secundarias y acceso al modal de carga. */
export function ProductImagesPanel({ images, error, busy, onOpen, }: { images: EditorImage[]; error?: string; busy?: boolean; onOpen: () => void; }) {

  const [primary, ...secondary] = images;

  return (
    <section
      className="product-images-panel"
      aria-labelledby="product-images-title"
      aria-busy={busy || undefined}
    >
      <h2 id="product-images-title">Imágenes</h2>
      <p className="producer-label">Imagen principal / carrusel</p>
      {primary ? (
        <button
          type="button"
          id="product-images-trigger"
          className="image-main"
          onClick={onOpen}
          aria-label="Cambiar imágenes del producto"
          aria-describedby={error ? 'images-error' : undefined}
        >
          <img src={primary.url} alt="" />
        </button>
      ) : (
        <button
          type="button"
          id="product-images-trigger"
          className={'image-upload-box' + (error ? ' invalid' : '')}
          onClick={onOpen}
          aria-describedby={error ? 'images-error' : undefined}
        >
          <span>
            <Icon name="plus" size={26} /> Subir Imagen
          </span>
          <small>JPG o PNG</small>
        </button>
      )}
      {error && (
        <p className="field-error" id="images-error">
          {error}
        </p>
      )}
      {busy && <p className="image-busy">Subiendo imágenes…</p>}
      {primary && (
        <>
          <p className="producer-label">
            {secondary.length ? 'Imágenes secundarias' : 'Galería (opcional)'}
          </p>
          <div className="image-thumbs">
            {secondary.map((image, index) => (
              <button
                type="button"
                key={image.key}
                onClick={onOpen}
                aria-label={`Ver imagen secundaria ${index + 1}`}
              >
                <img src={image.url} alt="" />
              </button>
            ))}
            {images.length < maxProductImages && (
              <button
                type="button"
                className="image-thumb-add"
                onClick={onOpen}
                aria-label="Agregar imagen a la galería"
              >
                <Icon name="plus" size={22} />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
