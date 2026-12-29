import type { ComponentProps } from 'react';
import { Modal } from '../Modal';
import { Icon } from './Icon';
import { ProductPreviewCard } from './ProductPreviewCard';

const copy = {
  publish: {
    title: '¿Publicar este producto?',
    text: [
      'Producto estará visible en la tienda.',
      'Podrás editarlo o despublicarlo cuando quieras.',
    ],
    action: 'Publicar producto',
    busy: 'Publicando…',
    icon: 'upload',
  },
  unpublish: {
    title: '¿Despublicar producto?',
    text: [
      'El producto se ocultará de la tienda y quedará guardado como borrador en «Mis productos». Podrás volver a publicarlo en cualquier momento.',
    ],
    action: 'Despublicar',
    busy: 'Despublicando…',
    icon: 'eyeOff',
  },
} as const;

export type ProductDialogMode = keyof typeof copy;

// Mientras se guarda, Escape y el fondo no cierran el diálogo.
const keepOpen = () => {};

/** Confirmación para publicar o despublicar, con la vista previa del producto. */
export function PublishDialog({ mode, product, busy, onConfirm, onCancel, }: { mode: ProductDialogMode; product: ComponentProps<typeof ProductPreviewCard>; busy: boolean; onConfirm: () => void; onCancel: () => void; }) {

  const text = copy[mode];

  return (
    <Modal
      title={text.title}
      onClose={busy ? keepOpen : onCancel}
      className="producer-dialog publish-dialog"
    >
      {text.text.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <ProductPreviewCard {...product} />
      <div className="producer-dialog-actions">
        <button
          type="button"
          className="producer-btn ghost"
          onClick={onCancel}
          disabled={busy}
        >
          Cancelar <Icon name="close" />
        </button>
        <button
          type="button"
          className="producer-btn primary"
          onClick={onConfirm}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? text.busy : text.action} <Icon name={text.icon} />
        </button>
      </div>
    </Modal>
  );
}
