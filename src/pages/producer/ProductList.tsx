import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { updateProduct } from '../../api/producer';
import { categories } from '../../data/categories';
import { tagNames } from '../../data/sustainabilityTags';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/producer/Icon';
import { ProductPreviewCard } from '../../components/producer/ProductPreviewCard';
import { PublishDialog } from '../../components/producer/PublishDialog';
import type { ProductDialogMode } from '../../components/producer/PublishDialog';
import { Toast } from '../../components/producer/Toast';
import type { ToastMessage } from '../../components/producer/Toast';
import { useProducerId } from '../../components/producer/useProducerId';
import { useProducerProducts } from '../../store/producerProducts';
import type { ProducerProductEntry, ProducerProductStatus } from '../../store/producerProducts';
import { clp } from './productSchema';

const statusLabel: Record<ProducerProductStatus, string> = {
  published: 'Publicado',
  draft: 'Borrador',
  archived: 'Archivado',
};

const successText: Record<ProductDialogMode, string> = {
  publish: 'Producto publicado con éxito',
  unpublish: 'Producto despublicado. Quedó guardado como borrador',
  archive: 'Producto archivado con éxito',
  delete: 'Producto eliminado con éxito',
};

type Dialog = {
  mode: ProductDialogMode | 'preview';
  product: ProducerProductEntry;
};

const failure = (cause: unknown) => cause instanceof ApiError
    ? cause.message
    : 'Ocurrió un error inesperado. Inténtalo nuevamente.';

// Mismos requisitos que el botón Publicar del formulario.
const publishable = (product: ProducerProductEntry) => product.stock >= 1 &&
  product.description.trim().length >= 20 &&
  product.imageUrl !== null;

const previewProps = (product: ProducerProductEntry) => ({
  name: product.name,
  description: product.description,
  image: product.imageUrl ?? undefined,
  tags: tagNames(product.tags),
  co2Avoided: product.co2Avoided,
  price: product.finalPrice,
});

/** Pantalla «Mis productos»: estado vacío, filtros y tabla con las acciones de cada producto. */
export function ProductList() {

  const producerId = useProducerId();
  const location = useLocation();
  const navigate = useNavigate();
  const all = useProducerProducts((state) => state.products);
  const record = useProducerProducts((state) => state.record);
  const remove = useProducerProducts((state) => state.remove);
  const [query, setQuery] = useState('');
  const [status, setStatusFilter] = useState<ProducerProductStatus | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(
    (location.state as { toast?: ToastMessage } | null)?.toast ?? null,
  );

  const notify = useCallback(
    (tone: ToastMessage['tone'], text: string) => setToast({ tone, text, id: Date.now() }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);
  const closeDialog = useCallback(() => setDialog(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);

  // El aviso recibido desde el formulario se muestra una sola vez.
  useEffect(() => {

    if (location.state) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  if (producerId === null) {
    return null;
  }

  const products = all
    .filter((product) => product.producerId === producerId)
    .toSorted((a, b) => a.id - b.id);
  const search = query.trim().toLowerCase();
  const visible = products.filter(
    (product) => (!search ||
        product.name.toLowerCase().includes(search) ||
        String(product.id) === search.replace(/^id\s*/, '')) &&
      (!status || product.status === status) &&
      (!categoryId || product.categoryId === Number(categoryId)),
  );

  function openDialog(mode: Dialog['mode'], product: ProducerProductEntry) {

    setMenu(null);

    if (mode === 'publish' && !publishable(product)) {
      notify(
        'error',
        'Para publicar, agrega la imagen principal, al menos una unidad de stock y una descripción de 20 caracteres.',
      );

      return;
    }

    setDialog({ mode, product });
  }

  async function confirm( mode: ProductDialogMode, product: ProducerProductEntry, ) {

    if (producerId === null) {
      return;
    }

    setBusy(true);

    try {
      // El backend no elimina productos: al archivar o eliminar se ocultan de la tienda.
      const updated = await updateProduct(producerId, product.id, {
        isActive: mode === 'publish',
      });

      if (mode === 'delete') {
        remove(producerId, product.id);
      } else {
        record(updated, undefined, mode === 'archive' ? 'archived' : undefined);
      }

      notify('success', successText[mode]);
    } catch (cause) {
      notify('error', failure(cause));
    } finally {
      setBusy(false);

      setDialog(null);
    }
  }

  // El diseño usa «Mis productos» en el estado vacío y «Mis Productos» en el listado.
  const heading = (
    <header className="product-list-heading">
      <h1 className="producer-title">
        {products.length ? 'Mis Productos' : 'Mis productos'}
      </h1>
      <p className="producer-subtitle">
        administra tu catálogo y mantén tu información al día
      </p>
    </header>
  );

  if (!products.length) {
    return (
      <section className="product-list">
        {heading}
        <div className="product-list-empty">
          <span className="product-list-empty-icon" aria-hidden="true">
            <Icon name="bag" size={84} />
          </span>
          <h2>Tu primer producto empieza aquí</h2>
          <p>Agrega lo que creas y comparte tu historia con la comunidad.</p>
          <Link
            className="producer-btn primary"
            to="/productores/productos/nuevo"
          >
            Crear un producto <Icon name="plus" />
          </Link>
        </div>
        <Toast toast={toast} onClose={closeToast} />
      </section>
    );
  }

  return (
    <section className="product-list">
      <div className="product-list-actions">
        <Link
          className="producer-btn primary"
          to="/productores/productos/nuevo"
        >
          Nuevo Producto <Icon name="plus" />
        </Link>
      </div>
      {heading}

      <div className="product-list-filters" role="search">
        <label className="producer-field search">
          <span className="producer-label">Buscar productos</span>
          <input
            className="producer-input"
            type="search"
            placeholder="Buscar por nombre o código"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="producer-field">
          <span className="producer-label">Estado</span>
          <select
            className="producer-input"
            value={status}
            onChange={(event) => setStatusFilter(event.target.value as ProducerProductStatus | '')
            }
          >
            <option value="">Todos</option>
            {Object.entries(statusLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="producer-field">
          <span className="producer-label">Categoría</span>
          <select
            className="producer-input"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.apiId} value={category.apiId}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <table className="product-table">
        <thead>
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Precio</th>
            <th scope="col">Stock</th>
            <th scope="col">Estado</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((product) => (
            <tr key={product.id}>
              <td>
                <div className="product-table-item">
                  <span className="product-table-thumb">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt="" />
                    ) : (
                      <Icon name="bag" size={36} />
                    )}
                  </span>
                  <span>
                    <span className="product-table-name">{product.name}</span>
                    <small>ID{product.id}</small>
                  </span>
                </div>
              </td>
              <td>{clp(product.finalPrice)}</td>
              <td>{product.stock}</td>
              <td>
                <span className={'status-pill ' + product.status}>
                  {statusLabel[product.status]}
                </span>
              </td>
              <td>
                <div className="product-table-actions">
                  <Link
                    className="producer-btn soft small"
                    to={`/productores/productos/${product.id}/editar`}
                    aria-label={`Editar ${product.name}`}
                  >
                    Editar <Icon name="pencil" size={14} />
                  </Link>
                  <button
                    type="button"
                    className="producer-btn primary small"
                    disabled={product.status === 'published'}
                    aria-label={`Publicar ${product.name}`}
                    onClick={() => openDialog('publish', product)}
                  >
                    Publicar <Icon name="upload" size={14} />
                  </button>
                  <MoreMenu
                    product={product}
                    open={menu === product.id}
                    onToggle={() => setMenu(menu === product.id ? null : product.id)
                    }
                    onClose={closeMenu}
                    onSelect={(mode) => openDialog(mode, product)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!visible.length && (
        <p className="producer-status product-list-no-results" role="status">
          No hay productos que coincidan con la búsqueda.
        </p>
      )}

      {dialog?.mode === 'preview' && (
        <Modal
          title="Vista previa del producto"
          onClose={closeDialog}
          className="producer-dialog preview-dialog"
        >
          <button
            type="button"
            className="producer-btn ghost preview-close"
            onClick={closeDialog}
          >
            Cerrar Vista previa <Icon name="close" />
          </button>
          <ProductPreviewCard {...previewProps(dialog.product)} />
        </Modal>
      )}
      {dialog && dialog.mode !== 'preview' && (
        <PublishDialog
          mode={dialog.mode}
          product={previewProps(dialog.product)}
          busy={busy}
          onConfirm={() => void confirm(dialog.mode as ProductDialogMode, dialog.product)
          }
          onCancel={closeDialog}
        />
      )}
      <Toast toast={toast} onClose={closeToast} />
    </section>
  );
}

/** Menú «Más» de cada fila: vista previa, despublicar o archivar y eliminar. */
function MoreMenu({ product, open, onToggle, onClose, onSelect, }: { product: ProducerProductEntry; open: boolean; onToggle: () => void; onClose: () => void; onSelect: (mode: Dialog['mode']) => void; }) {

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {

    if (!open) {
      return;
    }

    function outside(event: MouseEvent) {

      if (!ref.current?.contains(event.target as Node)) {
        onClose();
      }
    }

    function escape(event: KeyboardEvent) {

      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('mousedown', outside);

    document.addEventListener('keydown', escape);

    return () => {

      document.removeEventListener('mousedown', outside);

      document.removeEventListener('keydown', escape);
    };
  }, [open, onClose]);

  return (
    <div className="more-menu" ref={ref}>
      <button
        type="button"
        className={'more-menu-trigger' + (open ? ' open' : '')}
        aria-expanded={open}
        aria-label={`Más acciones para ${product.name}`}
        onClick={onToggle}
      >
        Más <Icon name="eye" size={14} />
      </button>
      {open && (
        <div className="more-menu-list">
          <button type="button" onClick={() => onSelect('preview')}>
            <Icon name="eye" size={16} /> Vista previa
          </button>
          {product.status === 'published' && (
            <button type="button" onClick={() => onSelect('unpublish')}>
              <Icon name="eyeOff" size={16} /> Despublicar
            </button>
          )}
          {product.status !== 'archived' && (
            <button type="button" onClick={() => onSelect('archive')}>
              <Icon name="folder" size={16} /> Archivar
            </button>
          )}
          <button
            type="button"
            className="danger"
            onClick={() => onSelect('delete')}
          >
            <Icon name="trash" size={16} /> Eliminar
          </button>
        </div>
      )}
    </div>
  );
}
