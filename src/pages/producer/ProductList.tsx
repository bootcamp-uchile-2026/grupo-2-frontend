import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { ProductImage } from '../../components/ProductImage';
import { getInventory, getManagedProduct, getFileUrl, updateProduct } from '../../api/producer';
import { tagNames } from '../../data/sustainabilityTags';
import { Modal } from '../../components/Modal';
import { Icon } from '../../components/producer/Icon';
import { ProductPreviewCard } from '../../components/producer/ProductPreviewCard';
import { PublishDialog } from '../../components/producer/PublishDialog';
import type { ProductDialogMode } from '../../components/producer/PublishDialog';
import { Toast } from '../../components/producer/Toast';
import type { ToastMessage } from '../../components/producer/Toast';
import { useProducerId } from '../../components/producer/useProducerId';
import type { InventoryItem } from '../../api/producer';
import { clp } from './productSchema';

type ProducerProductStatus = 'published' | 'draft';

type ProducerProductEntry = Pick<
  InventoryItem,
  'id' | 'name' | 'stock' | 'finalPrice' | 'primaryImageFileId' | 'co2Avoided'
> & {
  status: ProducerProductStatus;
  description: string;
  tags: number[];
  imageUrl: string | null;
};

function row(item: InventoryItem): ProducerProductEntry {

  return {
    ...item,
    status: item.isActive ? 'published' : 'draft',
    description: '',
    tags: [],
    imageUrl: null,
  };
}

const statusLabel: Record<ProducerProductStatus, string> = {
  published: 'Publicado',
  draft: 'Borrador',
};

const successText: Record<ProductDialogMode, string> = {
  publish: 'Producto publicado con éxito',
  unpublish: 'Producto despublicado. Quedó guardado como borrador',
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

  if (producerId === null) {
    return null;
  }

  return <Inventory key={producerId} producerId={producerId} />;
}

function Inventory({ producerId }: { producerId: number }) {

  const [products, setProducts] = useState<ProducerProductEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    getInventory(producerId, controller.signal)
      .then((items) => {

        if (!controller.signal.aborted) {
          setProducts(items.map(row));

          setLoading(false);
        }
      })
      .catch((reason) => {

        if (!controller.signal.aborted) {
          setError(failure(reason));

          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [producerId, attempt]);

  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatusFilter] = useState<ProducerProductStatus | ''>('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(
    (location.state as { toast?: ToastMessage } | null)?.toast ?? null,
  );

  // Conserva la distribución posterior al guardado aunque se cierre el aviso.
  const [afterCreate] = useState(() => toast?.tone === 'success');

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

  if (loading) {
    return <p role="status">Cargando mis productos…</p>;
  }

  if (error) {
    return (
      <section>
        <p role="alert">{error}</p>
        <button
          className="producer-btn primary"
          onClick={() => {

            setError('');

            setLoading(true);

            retry(attempt + 1);
          }}
        >
          Reintentar
        </button>
      </section>
    );
  }

  const search = query.trim().toLowerCase();
  const visible = products.filter(
    (product) => (!search ||
        product.name.toLowerCase().includes(search) ||
        String(product.id) === search.replace(/^id\s*/, '')) &&
      (!status || product.status === status),
  );

  async function openDialog( mode: Dialog['mode'], product: ProducerProductEntry, ) {

    setMenu(null);

    // La lista no incluye descripción ni atributos. Consultarlos solo al abrir la ficha.
    try {
      const detail = await getManagedProduct(producerId, product.id);
      const imageUrl = detail.primaryImageFileId
        ? await getFileUrl(detail.primaryImageFileId).catch(() => null)
        : null;

      product = {
        ...product,
        description: detail.description ?? '',
        tags: detail.sustainabilityAttributeIds ?? [],
        imageUrl,
        stock: detail.stock,
      };
    } catch (reason) {
      notify('error', failure(reason));

      return;
    }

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
      const updated = await updateProduct(producerId, product.id, {
        isActive: mode === 'publish',
      });

      if (updated.isActive !== (mode === 'publish')) {
        throw new ApiError(
          'El servidor no confirmó el estado solicitado.',
          409,
        );
      }

      setProducts((current) => current.map((item) => (item.id === updated.id ? row(updated) : item)),
      );

      notify('success', successText[mode]);
    } catch (cause) {
      notify('error', failure(cause));
    } finally {
      setBusy(false);

      setDialog(null);
    }
  }

  const heading = (
    <header className="product-list-heading">
      <h1 className="producer-title">Mis productos</h1>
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
            Crear un producto <img src="/img/producer-list/Add.svg" alt="" />
          </Link>
        </div>
        <Toast toast={toast} onClose={closeToast} />
      </section>
    );
  }

  return (
    <section className="product-list" data-after-create={afterCreate}>
      <div className="product-list-actions">
        <Link
          className="producer-btn primary"
          to="/productores/productos/nuevo"
        >
          Nuevo Producto <img src="/img/producer-list/Add.svg" alt="" />
        </Link>
      </div>
      {heading}

      <InventoryFilters
        query={query}
        setQuery={setQuery}
        status={status}
        setStatusFilter={setStatusFilter}
      />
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
                    {product.primaryImageFileId ? (
                      <ProductImage
                        name={product.name}
                        fileId={product.primaryImageFileId}
                      />
                    ) : product.imageUrl ? (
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
                    Editar <img src="/img/producer-list/Edit.svg" alt="" />
                  </Link>
                  <button
                    type="button"
                    className="producer-btn primary small"
                    disabled={product.status === 'published'}
                    aria-label={`Publicar ${product.name}`}
                    onClick={() => openDialog('publish', product)}
                  >
                    Publicar <img src="/img/producer-list/Export.svg" alt="" />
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

/** Menú «Más» de cada fila: vista previa y despublicación. */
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
        Más <img src="/img/producer-list/Eye.svg" alt="" />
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
        </div>
      )}
    </div>
  );
}

function StatusFilter({ value, onChange, }: { value: ProducerProductStatus | ''; onChange: (status: ProducerProductStatus | '') => void; }) {

  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {

    if (!open) {
      return;
    }

    function outside(event: PointerEvent) {

      if (!wrapper.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', outside);

    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function select(status: ProducerProductStatus | '') {

    onChange(status);

    setOpen(false);

    trigger.current?.focus();
  }

  return (
    <div
      className="producer-field inventory-status"
      ref={wrapper}
      onBlur={(event) => {

        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {

        if (event.key === 'Escape') {
          setOpen(false);

          trigger.current?.focus();
        }
      }}
    >
      <span className="producer-label" id="inventory-status-label">
        Estado
      </span>
      <button
        type="button"
        className="producer-input"
        aria-labelledby="inventory-status-label inventory-status-value"
        aria-expanded={open}
        ref={trigger}
        onClick={() => setOpen(!open)}
      >
        <span id="inventory-status-value">
          {value ? statusLabel[value] : 'Estado'}
        </span>
        <img src="/img/producer-list/CaretDown.svg" alt="" />
      </button>
      {open && (
        <div className="inventory-options">
          {value && (
            <button type="button" onClick={() => select('')}>
              Todos
            </button>
          )}
          {(['published', 'draft'] as const).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={value === key}
              onClick={() => select(key)}
            >
              {statusLabel[key]}
            </button>
          ))}
          <button
            type="button"
            disabled
            title="El servidor aún no admite productos archivados"
          >
            Archivado
          </button>
        </div>
      )}
    </div>
  );
}

export function InventoryFilters({ query, setQuery, status, setStatusFilter, }: { query: string; setQuery: (query: string) => void; status: ProducerProductStatus | ''; setStatusFilter: (status: ProducerProductStatus | '') => void; }) {

  return (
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
      <StatusFilter value={status} onChange={setStatusFilter} />
    </div>
  );
}
