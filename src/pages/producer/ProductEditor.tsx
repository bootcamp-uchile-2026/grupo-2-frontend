import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { createProduct, deleteProductImage, getFileUrl, getManagedProduct, setPrimaryProductImage, updateProduct, uploadProductImage } from '../../api/producer';
import type { ManagedProduct } from '../../api/producer';
import { useCategories } from '../../components/producer/useCategories';
import { tagNames } from '../../data/sustainabilityTags';
import { Icon } from '../../components/producer/Icon';
import { ImageUploadModal } from '../../components/producer/ImageUploadModal';
import type { EditorImage } from '../../components/producer/productImages';
import { ProductImagesPanel } from '../../components/producer/ProductImagesPanel';
import { PublishDialog } from '../../components/producer/PublishDialog';
import { StockStepper } from '../../components/producer/StockStepper';
import { TagSelect } from '../../components/producer/TagSelect';
import { Toast } from '../../components/producer/Toast';
import type { ToastMessage } from '../../components/producer/Toast';
import { useProducerId } from '../../components/producer/useProducerId';
import { categoryFields, clp, digits, emptyProduct, finalPrice, materialsLabel, offerChanges, offerPriceOf, toCreateInput, toFormValues, toUpdateInput, validateProduct } from './productSchema';
import type { ProductErrors, ProductField, ProductFormValues, SaveMode } from './productSchema';

type Action = 'draft' | 'save' | 'publish' | 'unpublish';

type Busy = Action | 'images' | null;

const fieldIds: Record<ProductField, string> = {
  name: 'product-name',
  categoryId: 'product-category',
  stock: 'product-stock',
  tags: 'product-tags',
  description: 'product-description',
  price: 'product-price',
  discount: 'product-discount',
  materials: 'product-materials',
  size: 'product-size',
  color: 'product-color',
  images: 'product-images-trigger',
};

const successText: Record<Action, string> = {
  draft: 'Borrador guardado con éxito',
  save: 'Cambios guardados correctamente',
  publish: 'Producto publicado con éxito',
  unpublish: 'Producto despublicado. Quedó guardado como borrador',
};

const failure = (cause: unknown) => cause instanceof ApiError
    ? cause.message
    : 'Ocurrió un error inesperado. Inténtalo nuevamente.';

/** Imágenes del servidor con la principal primero. Reutiliza las vistas previas ya cargadas. */
async function serverImages( product: ManagedProduct, known: Map<number, string>, ) {

  const sorted = product.images.toSorted(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary) ||
      a.displayOrder - b.displayOrder,
  );
  const urls = await Promise.allSettled(
    sorted.map((image) => known.get(image.id) ?? getFileUrl(image.fileId)),
  );

  return sorted.map((image, index): EditorImage => {

    const url = urls[index];

    return {
      key: 'image-' + image.id,
      imageId: image.id,
      url: url.status === 'fulfilled' ? url.value : '/img/logo.png',
    };
  });
}

/** Aplica en el backend las imágenes del formulario: elimina, sube y marca la principal. */
async function syncImages( producerId: number, product: ManagedProduct, images: EditorImage[], ) {

  const known = new Map<number, string>();

  for (const image of product.images) {
    if (!images.some((item) => item.imageId === image.id)) {
      await deleteProductImage(producerId, product.id, image.id);
    }
  }

  const ids: number[] = [];

  for (const image of images) {
    if (image.imageId) {
      ids.push(image.imageId);
    } else if (image.file) {
      const uploaded = await uploadProductImage(
        producerId,
        product.id,
        image.file,
      );

      ids.push(uploaded.id);
    }

    known.set(ids.at(-1)!, image.url);
  }

  if (ids[0]) {
    await setPrimaryProductImage(producerId, product.id, ids[0]);
  }

  const refreshed = await getManagedProduct(producerId, product.id);

  return { product: refreshed, images: await serverImages(refreshed, known) };
}

function Field({ field, label, errors, children, className = '', }: { field: ProductField; label: string; errors: ProductErrors; children: ReactNode; className?: string; }) {

  return (
    <div
      className={
        'producer-field ' + className + (errors[field] ? ' has-error' : '')
      }
    >
      <label
        className="producer-label"
        htmlFor={fieldIds[field]}
        id={fieldIds[field] + '-label'}
      >
        {label}
      </label>
      {children}
      {errors[field] && (
        <p className="field-error" id={fieldIds[field] + '-error'}>
          {errors[field]}
        </p>
      )}
    </div>
  );
}

/** Pantallas «Nuevo Producto» y «Editar producto» del portal de productores. */
export function ProductEditor() {

  const { productId: rawProductId } = useParams();
  const productId = rawProductId ? Number(rawProductId) : undefined;
  const editing = productId !== undefined;
  const invalidId = editing && (!Number.isInteger(productId) || productId <= 0);
  const producerId = useProducerId();
  const { categories, categoryError, retryCategories } = useCategories();
  const navigate = useNavigate();
  const location = useLocation();
  const [product, setProduct] = useState<ManagedProduct | null>(null);
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'not-found' | 'error'
  >(editing && !invalidId ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [values, setValues] = useState<ProductFormValues>(emptyProduct);
  const [saved, setSaved] = useState<ProductFormValues>(emptyProduct);
  const [images, setImages] = useState<EditorImage[]>([]);
  const [attempt, setAttempt] = useState<SaveMode | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [dialog, setDialog] = useState<
    'images' | 'publish' | 'unpublish' | null
  >(null);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(
    (location.state as { toast?: ToastMessage } | null)?.toast ?? null,
  );
  const imagesRef = useRef(images);

  const errors = attempt ? validateProduct(values, attempt, images.length) : {};
  const dirty =
    JSON.stringify(values) !== JSON.stringify(saved) ||
    (!editing && images.length > 0);
  const published = product?.isActive ?? false;
  const price = finalPrice(values.price, values.discount);

  const notify = useCallback(
    (tone: ToastMessage['tone'], text: string) => setToast({ tone, text, id: Date.now() }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  // El aviso recibido al crear el producto se muestra una sola vez.
  useEffect(() => {

    if (location.state) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {

    if (productId === undefined || invalidId || producerId === null) {
      return;
    }

    const controller = new AbortController();

    getManagedProduct(producerId, productId, controller.signal)
      .then(async (loaded) => {

        const loadedImages = await serverImages(loaded, new Map());

        if (controller.signal.aborted) {
          return;
        }

        const form = toFormValues(loaded);

        setProduct(loaded);

        setValues(form);

        setSaved(form);

        setImages(loadedImages);

        setStatus('ready');
      })
      .catch((cause: unknown) => {

        if (controller.signal.aborted) {
          return;
        }

        setLoadError(failure(cause));

        setStatus(
          cause instanceof ApiError && cause.status === 404
            ? 'not-found'
            : 'error',
        );
      });

    return () => controller.abort();
  }, [invalidId, producerId, productId]);

  // Avisa antes de cerrar la pestaña con cambios sin guardar.
  useEffect(() => {

    if (!dirty) {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();

    window.addEventListener('beforeunload', warn);

    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {

    imagesRef.current = images;
  }, [images]);

  // Las vistas previas locales se liberan al salir de la pantalla.
  useEffect(
    () => () => imagesRef.current.forEach(
        (image) => image.url.startsWith('blob:') && URL.revokeObjectURL(image.url),
      ),
    [],
  );

  function set<K extends keyof ProductFormValues>( field: K, value: ProductFormValues[K], ) {

    setValues((current) => ({ ...current, [field]: value }));
  }

  function describedBy(field: ProductField) {

    return errors[field] ? fieldIds[field] + '-error' : undefined;
  }

  function validate(mode: SaveMode) {

    const found = validateProduct(values, mode, images.length);
    const first = (Object.keys(fieldIds) as ProductField[]).find(
      (field) => found[field],
    );

    setAttempt(mode);

    if (!first) {
      return true;
    }

    if (found.size || found.color) {
      setVariantsOpen(true);
    }

    notify('error', 'Campo inválido. Revisa los campos marcados');

    requestAnimationFrame(() => document.getElementById(fieldIds[first])?.focus(),
    );

    return false;
  }

  function request(action: Action) {

    if (busy) {
      return;
    }

    if (action === 'unpublish') {
      if (validate('draft')) {
        setDialog('unpublish');
      }

      return;
    }

    const mode: SaveMode =
      action === 'publish' || (action === 'save' && published)
        ? 'publish'
        : 'draft';

    if (!validate(mode)) {
      return;
    }

    if (action === 'publish') {
      setDialog('publish');

      return;
    }

    void persist(action);
  }

  async function persist(action: Action) {

    if (producerId === null) {
      return;
    }

    const isActive =
      action === 'publish' ? true : action === 'unpublish' ? false : published;

    setBusy(action);

    try {
      if (!editing || !product) {
        // Primero guarda el borrador. Publica solo después de confirmar las imágenes y la oferta.
        const created = await createProduct(
          producerId,
          toCreateInput(values, false),
        );
        let next: ToastMessage = {
          tone: 'success',
          text: successText[action],
          id: Date.now(),
        };

        try {
          if (images.length) {
            await syncImages(producerId, created, images);
          }

          const offer = offerPriceOf(values);

          if (offer || isActive) {
            const result = await updateProduct(producerId, created.id, {
              ...(offer ? offerChanges(offer, null) : {}),
              isActive,
            });

            if (result.isActive !== isActive) {
              throw new Error('Estado no confirmado');
            }
          }
        } catch (reason) {
          next = {
            tone: 'error',
            text:
              'Se creó el producto ID ' +
              created.id +
              '. Revisa sus datos antes de volver a intentar. ' +
              failure(reason),
            id: Date.now(),
          };
        }

        setSaved(values);

        setDialog(null);

        // Como en el diseño, el producto nuevo aparece en «Mis productos» con el aviso.
        navigate('/productores/productos', { state: { toast: next } });

        return;
      }

      const updated = await updateProduct(
        producerId,
        product.id,
        toUpdateInput(values, isActive, product),
      );

      if (updated.isActive !== isActive) {
        throw new ApiError(
          'El servidor no confirmó el estado del producto.',
          409,
        );
      }

      const form = toFormValues(updated);

      setProduct(updated);

      setValues(form);

      setSaved(form);

      setAttempt(null);

      setDialog(null);

      notify('success', successText[action]);
    } catch (cause) {
      setDialog(null);

      notify('error', failure(cause));
    } finally {
      setBusy(null);
    }
  }

  async function saveImages(next: EditorImage[]) {

    setDialog(null);

    if (!editing || !product || producerId === null) {
      setImages(next);

      if (next.length) {
        notify('success', 'Imágenes listas. Se subirán al guardar el producto');
      }

      return;
    }

    setImages(next);

    setBusy('images');

    try {
      const result = await syncImages(producerId, product, next);

      next.forEach(
        (image) => image.url.startsWith('blob:') &&
          !result.images.some((item) => item.url === image.url) &&
          URL.revokeObjectURL(image.url),
      );

      setProduct(result.product);

      setImages(result.images);

      notify('success', 'Imágenes subidas con éxito');
    } catch (cause) {
      notify('error', 'No pudimos actualizar las imágenes: ' + failure(cause));

      getManagedProduct(producerId, product.id)
        .then(async (current) => {

          setProduct(current);

          setImages(await serverImages(current, new Map()));
        })
        .catch(() => {});
    } finally {
      setBusy(null);
    }
  }

  if (producerId === null) {
    return null;
  }

  if (status === 'loading') {
    return (
      <p className="producer-status" role="status">
        Cargando producto…
      </p>
    );
  }

  if (invalidId || status !== 'ready') {
    const notFound = invalidId || status === 'not-found';

    return (
      <section className="producer-placeholder">
        <h1 className="producer-title">
          {notFound
            ? 'Producto no encontrado'
            : 'No pudimos cargar el producto'}
        </h1>
        <p>
          {notFound
            ? 'El producto que buscas no existe o pertenece a otra tienda.'
            : loadError}
        </p>
        <Link className="producer-btn primary" to="/productores/productos">
          Volver a Mis productos
        </Link>
      </section>
    );
  }

  const fields = categoryFields(values.categoryId);
  const showMaterials = !values.categoryId || !!fields.materials;
  const hasVariants = !!(fields.size || fields.color);
  const saveAction: Action = editing ? 'save' : 'draft';
  const publishAction: Action = published ? 'unpublish' : 'publish';
  const saveState =
    busy === 'images'
      ? 'Subiendo imágenes…'
      : busy
        ? 'Guardando…'
        : dirty
          ? 'Cambios sin guardar'
          : editing
            ? published
              ? 'Publicado'
              : 'Borrador guardado'
            : '';

  return (
    <form
      className="product-editor"
      noValidate
      onSubmit={(event) => {

        event.preventDefault();

        request(saveAction);
      }}
    >
      <div className="product-editor-actions">
        <span
          className={'save-state' + (dirty && !busy ? ' dirty' : '')}
          role="status"
        >
          {saveState}
        </span>
        <button
          type="submit"
          className={
            'producer-btn soft' + (busy === saveAction ? ' pressed' : '')
          }
          disabled={busy !== null}
          aria-busy={busy === saveAction || undefined}
        >
          {busy === saveAction
            ? 'Guardando…'
            : editing
              ? 'Guardar cambios'
              : 'Guardar Borrador'}{' '}
          <Icon name={editing ? 'save' : 'bookmark'} />
        </button>
        <button
          type="button"
          className="producer-btn primary"
          disabled={busy !== null}
          onClick={() => request(publishAction)}
        >
          {published ? 'Despublicar' : 'Publicar'}{' '}
          <Icon name={published ? 'eyeOff' : 'upload'} />
        </button>
      </div>

      <header className="product-editor-heading">
        <h1 className="producer-title">
          {editing ? 'Editar producto' : 'Nuevo Producto'}
          {editing && (
            <span
              className={'status-pill ' + (published ? 'published' : 'draft')}
            >
              {published ? 'Publicado' : 'Borrador'}
            </span>
          )}
        </h1>
        {editing ? (
          <p className="producer-subtitle">
            administra tu catálogo y mantén tu información al día
          </p>
        ) : (
          <nav className="producer-subtitle" aria-label="Ruta de navegación">
            <Link to="/productores/productos">Mis productos</Link> /{' '}
            <span aria-current="page">Crear producto</span>
          </nav>
        )}
      </header>

      <div className="product-editor-grid">
        <section className="product-info" aria-labelledby="product-info-title">
          <h2 id="product-info-title">Información de producto</h2>

          <div className="producer-row name-row">
            <Field field="name" label="Nombre del producto" errors={errors}>
              <input
                id="product-name"
                className="producer-input"
                value={values.name}
                maxLength={200}
                autoComplete="off"
                aria-invalid={!!errors.name || undefined}
                aria-describedby={describedBy('name')}
                onChange={(event) => set('name', event.target.value)}
              />
            </Field>
            <Field
              field="stock"
              label="Stock *"
              errors={errors}
              className="stock-field"
            >
              <StockStepper
                id="product-stock"
                value={values.stock}
                invalid={!!errors.stock}
                describedBy={describedBy('stock')}
                onChange={(stock) => set('stock', stock)}
              />
            </Field>
          </div>

          <div className="producer-row tags-row">
            <div className="producer-field">
              <span className="producer-label" id="product-tags-label">
                Etiquetas sustentables
              </span>
              <TagSelect
                labelId="product-tags-label"
                value={values.tags}
                onChange={(tags) => set('tags', tags)}
              />
            </div>
          </div>

          <Field field="description" label="Descripción" errors={errors}>
            <textarea
              id="product-description"
              className="producer-input"
              rows={4}
              maxLength={2000}
              value={values.description}
              aria-invalid={!!errors.description || undefined}
              aria-describedby={describedBy('description')}
              onChange={(event) => set('description', event.target.value)}
            />
          </Field>

          <div className="producer-row price-row">
            <Field field="price" label="Precio (CLP)*" errors={errors}>
              <input
                id="product-price"
                className="producer-input"
                inputMode="numeric"
                placeholder="$0"
                value={values.price}
                aria-invalid={!!errors.price || undefined}
                aria-describedby={describedBy('price')}
                onChange={(event) => set(
                    'price',
                    digits(event.target.value)
                      ? clp(Number(digits(event.target.value).slice(0, 8)))
                      : '',
                  )
                }
              />
            </Field>
            <Field field="discount" label="Descuento" errors={errors}>
              <input
                id="product-discount"
                className="producer-input"
                inputMode="numeric"
                placeholder="0%"
                value={values.discount}
                aria-invalid={!!errors.discount || undefined}
                aria-describedby={describedBy('discount')}
                onChange={(event) => set(
                    'discount',
                    event.target.value.replace(/[^\d%]/g, '').slice(0, 4),
                  )
                }
                onBlur={() => set(
                    'discount',
                    digits(values.discount)
                      ? Number(digits(values.discount)) + '%'
                      : '',
                  )
                }
              />
            </Field>
            <div className="producer-field">
              <label className="producer-label" htmlFor="product-final-price">
                Precio final
              </label>
              <input
                id="product-final-price"
                className="producer-input"
                readOnly
                tabIndex={-1}
                value={values.price ? clp(errors.discount ? 0 : price) : ''}
              />
            </div>
          </div>

          {showMaterials && (
            <Field
              field="materials"
              label={materialsLabel[fields.materials ?? 'material']}
              errors={errors}
            >
              <input
                id="product-materials"
                className="producer-input"
                maxLength={150}
                value={values.materials}
                aria-invalid={!!errors.materials || undefined}
                aria-describedby={describedBy('materials')}
                onChange={(event) => set('materials', event.target.value)}
              />
            </Field>
          )}
        </section>

        <aside className="product-side">
          <ProductImagesPanel
            images={images}
            error={errors.images}
            busy={busy === 'images'}
            onOpen={() => setDialog('images')}
          />

          <section
            className="product-options"
            aria-labelledby="product-options-title"
          >
            <h3 className="producer-label" id="product-options-title">
              Opciones adicionales
            </h3>
            <button
              type="button"
              className="option-toggle"
              aria-expanded={hasVariants ? variantsOpen : undefined}
              aria-controls={hasVariants ? 'product-variants' : undefined}
              disabled={!hasVariants}
              onClick={() => setVariantsOpen(!variantsOpen)}
            >
              Variantes, Tallas, Colores{' '}
              {hasVariants ? (
                <Icon name="chevron" size={14} />
              ) : (
                <small>
                  {values.categoryId
                    ? 'No aplica a esta categoría'
                    : 'Elige una categoría'}
                </small>
              )}
            </button>
            {hasVariants && variantsOpen && (
              <div className="product-variants" id="product-variants">
                {fields.size && (
                  <Field field="size" label="Talla" errors={errors}>
                    <input
                      id="product-size"
                      className="producer-input"
                      maxLength={30}
                      value={values.size}
                      aria-invalid={!!errors.size || undefined}
                      aria-describedby={describedBy('size')}
                      onChange={(event) => set('size', event.target.value)}
                    />
                  </Field>
                )}
                {fields.color && (
                  <Field field="color" label="Color" errors={errors}>
                    <input
                      id="product-color"
                      className="producer-input"
                      maxLength={50}
                      value={values.color}
                      aria-invalid={!!errors.color || undefined}
                      aria-describedby={describedBy('color')}
                      onChange={(event) => set('color', event.target.value)}
                    />
                  </Field>
                )}
              </div>
            )}
            <details open={!!errors.categoryId || undefined}>
              <summary className="option-toggle">
                SEO y Orden del catálogo <Icon name="chevron" size={14} />
              </summary>
              <Field
                field="categoryId"
                label="Categoría *"
                errors={errors}
                className="category-field"
              >
                <select
                  id="product-category"
                  className="producer-input"
                  value={values.categoryId}
                  disabled={editing}
                  aria-invalid={!!errors.categoryId || undefined}
                  aria-describedby={
                    describedBy('categoryId') ??
                    (editing ? 'product-category-hint' : undefined)
                  }
                  onChange={(event) => set('categoryId', event.target.value)}
                >
                  <option value="">Selecciona</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {categoryError && (
                  <button
                    className="producer-btn soft"
                    type="button"
                    onClick={retryCategories}
                  >
                    Reintentar carga de categorías
                  </button>
                )}
                {editing && (
                  <p className="field-hint" id="product-category-hint">
                    No se puede cambiar después de crear el producto.
                  </p>
                )}
              </Field>
            </details>
          </section>

          <p className="required-note">*Campos obligatorios para publicar</p>
        </aside>
      </div>

      {dialog === 'images' && (
        <ImageUploadModal
          images={images}
          onCancel={closeDialog}
          onSave={saveImages}
        />
      )}

      {(dialog === 'publish' || dialog === 'unpublish') && (
        <PublishDialog
          mode={dialog}
          busy={busy === dialog}
          onCancel={closeDialog}
          onConfirm={() => void persist(dialog)}
          product={{
            name: values.name.trim(),
            description: values.description.trim(),
            image: images[0]?.url,
            tags: tagNames(values.tags),
            co2Avoided: product?.co2Avoided ?? 0,
            price,
          }}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
    </form>
  );
}
