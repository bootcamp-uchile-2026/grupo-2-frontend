
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  getCategories,
  getManagedProduct,
  updateManagedProduct,
  type ApiCategory,
} from '../api/client';
import { useAccount } from '../store/account';

type ProductDraft = {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  stock: string;
  weight: string;
  dimensions: string;
  materials: string;
  origin: string;
  sustainability: string[];
  imageNames: string[];
};

const emptyDraft: ProductDraft = {
  name: '',
  categoryId: '',
  description: '',
  price: '',
  stock: '',
  weight: '',
  dimensions: '',
  materials: '',
  origin: '',
  sustainability: [],
  imageNames: [],
};

const sustainabilityOptions = [
  'Materiales reciclados',
  'Materiales orgánicos',
  'Producción local',
  'Hecho a mano',
  'Comercio justo',
  'Empaque sustentable',
];

const DRAFT_KEY = 'buen-origen-producer-product-draft';

export function ProducerProductForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAccount();
  const fileInput = useRef<HTMLInputElement>(null);

  // Obtiene el ID directamente desde la URL.
  // Ejemplo: /productor/productos/5/editar
  const editMatch = location.pathname.match(
    /^\/productor\/productos\/(\d+)\/editar\/?$/
  );

  const id = editMatch ? editMatch[1] : null;
  const editing = id !== null;

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [images, setImages] = useState<{ name: string; url: string }[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);

  const [originalCo2, setOriginalCo2] = useState(0);
  const [originalAttributes, setOriginalAttributes] = useState<number[]>([]);
  const [originalDetails, setOriginalDetails] = useState<
    Record<string, string | number | null> | undefined
  >();

  // Cargar categorías.
  useEffect(() => {
    const controller = new AbortController();

    getCategories(
      {
        page: 0,
        size: 100,
        sortBy: 'name',
        sortDirection: 'ASC',
      },
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setCategories(result.content);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNotice('No pudimos cargar las categorías.');
        }
      });

    return () => controller.abort();
  }, []);

  // Cargar información del producto cuando estamos editando.
  useEffect(() => {
    if (!id || !user?.producerId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setNotice('');

    getManagedProduct(
      user.producerId,
      Number(id),
      controller.signal
    )
      .then((product) => {
        if (controller.signal.aborted) return;

        setDraft({
          ...emptyDraft,
          name: product.name ?? '',
          categoryId: String(product.categoryId ?? ''),
          description: product.description ?? '',
          price: String(product.price ?? ''),
          stock: String(product.stock ?? ''),
        });

        setOriginalCo2(product.co2Avoided ?? 0);
        setOriginalAttributes(
          product.sustainabilityAttributeIds ?? []
        );
        setOriginalDetails(product.details ?? undefined);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setNotice(
            error instanceof Error
              ? error.message
              : 'No pudimos cargar el producto.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [id, user?.producerId]);

  // Liberar las vistas previas de imágenes.
  useEffect(() => {
    return () => {
      images.forEach((image) => URL.revokeObjectURL(image.url));
    };
  }, [images]);

  function update<K extends keyof ProductDraft>(
    key: K,
    value: ProductDraft[K]
  ) {
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function chooseImages(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files).filter((file) =>
      file.type.startsWith('image/')
    );

    const next = selected
      .slice(0, Math.max(0, 5 - images.length))
      .map((file) => ({
        name: file.name,
        url: URL.createObjectURL(file),
      }));

    setImages((current) => [...current, ...next]);
  }

  function validate() {
    const next: string[] = [];

    if (draft.name.trim().length < 3) {
      next.push('El nombre debe tener al menos 3 caracteres.');
    }

    if (!draft.categoryId) {
      next.push('Selecciona una categoría.');
    }

    if (draft.description.trim().length < 20) {
      next.push('La descripción debe tener al menos 20 caracteres.');
    }

    if (!(Number(draft.price) > 0)) {
      next.push('Ingresa un precio mayor que cero.');
    }

    if (
      !Number.isInteger(Number(draft.stock)) ||
      Number(draft.stock) < 0
    ) {
      next.push('El stock debe ser un entero igual o mayor que cero.');
    }

    if (!editing && images.length === 0) {
      next.push('Agrega al menos una imagen del producto.');
    }

    setErrors(next);
    return next.length === 0;
  }

  function saveDraft() {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setNotice('Borrador guardado en este navegador.');
  }

  async function saveProduct() {
    if (!validate() || !user?.producerId || !id) return;

    setSaving(true);
    setNotice('');

    try {
      await updateManagedProduct(
        user.producerId,
        Number(id),
        {
          name: draft.name.trim(),
          description: draft.description.trim(),
          price: Number(draft.price),
          stock: Number(draft.stock),
          co2Avoided: originalCo2,
          sustainabilityAttributeIds: originalAttributes,
          ...(originalDetails
            ? { details: originalDetails }
            : {}),
        }
      );

      navigate('/productor/productos', {
        state: {
          notice: 'Producto actualizado correctamente.',
        },
      });
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'No pudimos guardar los cambios.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (
    user?.role !== 'PRODUCER' ||
    user.producerId == null
  ) {
    return (
      <section className="producer-notice">
        <h1>Productos</h1>
        <p>Necesitas una cuenta de productor para continuar.</p>
        <Link
          className="producer-primary-button"
          to="/acceso"
        >
          Iniciar sesión
        </Link>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="producer-form-page">
        <p>Cargando información del producto...</p>
      </section>
    );
  }

  return (
    <section className="producer-form-page">
      <div className="producer-form-heading">
        <div>
          <p className="producer-eyebrow">
            Mis productos / {editing ? 'Editar producto' : 'Crear producto'}
          </p>

          <h1>
            {editing ? 'Editar producto' : 'Nuevo producto'}
          </h1>

          <p>
            {editing
              ? 'Actualiza la información de tu producto.'
              : 'Completa la información de tu producto.'}
          </p>
        </div>

        <div className="producer-form-heading-actions">
          <button
            type="button"
            className="producer-secondary-button"
            onClick={saveDraft}
          >
            Guardar borrador
          </button>
        </div>
      </div>

      {notice && (
        <p className="producer-form-notice" role="alert">
          {notice}
        </p>
      )}

      {errors.length > 0 && (
        <div className="producer-error" role="alert">
          <strong>Revisa estos campos:</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="producer-form-layout">
        <form
          className="producer-product-form"
          onSubmit={(event) => {
            event.preventDefault();

            if (editing) {
              void saveProduct();
            } else {
              setNotice(
                'La creación de productos requiere conectar el endpoint POST y la carga de imágenes.'
              );
            }
          }}
        >
          <section className="producer-form-section">
            <h2>Información del producto</h2>

            <label>
              Nombre del producto *
              <input
                value={draft.name}
                onChange={(event) =>
                  update('name', event.target.value)
                }
                placeholder="Nombre del producto"
              />
            </label>

            <div className="producer-form-two-cols">
              <label>
                Categoría *
                <select
                  value={draft.categoryId}
                  disabled={editing}
                  onChange={(event) =>
                    update('categoryId', event.target.value)
                  }
                >
                  <option value="">Seleccionar categoría</option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>

                {editing && (
                  <small>
                    La categoría no se puede modificar desde el backend.
                  </small>
                )}
              </label>

              <label>
                Stock disponible *
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={draft.stock}
                  onChange={(event) =>
                    update('stock', event.target.value)
                  }
                />
              </label>
            </div>

            <label>
              Descripción del producto *
              <textarea
                rows={5}
                value={draft.description}
                onChange={(event) =>
                  update('description', event.target.value)
                }
                placeholder="Describe tu producto."
              />
            </label>

            <div className="producer-form-three-cols">
              <label>
                Precio (CLP) *
                <input
                  type="number"
                  min="1"
                  value={draft.price}
                  onChange={(event) =>
                    update('price', event.target.value)
                  }
                />
              </label>

              <label>
                Peso
                <input
                  value={draft.weight}
                  onChange={(event) =>
                    update('weight', event.target.value)
                  }
                  placeholder="Ej. 500 g"
                  disabled={editing}
                />
              </label>

              <label>
                Dimensiones
                <input
                  value={draft.dimensions}
                  onChange={(event) =>
                    update('dimensions', event.target.value)
                  }
                  placeholder="Ej. 20 × 30 cm"
                  disabled={editing}
                />
              </label>
            </div>

            <label>
              Materiales
              <input
                value={draft.materials}
                onChange={(event) =>
                  update('materials', event.target.value)
                }
                disabled={editing}
              />
            </label>

            <label>
              Origen / elaboración
              <input
                value={draft.origin}
                onChange={(event) =>
                  update('origin', event.target.value)
                }
                disabled={editing}
              />
            </label>
          </section>

          {!editing && (
            <section className="producer-form-section">
              <h2>Atributos de sustentabilidad</h2>

              <p>
                La selección de atributos se conectará al catálogo del backend.
              </p>

              <div className="producer-sustainability-options">
                {sustainabilityOptions.map((option) => (
                  <label key={option}>
                    <input
                      type="checkbox"
                      checked={draft.sustainability.includes(option)}
                      onChange={(event) =>
                        update(
                          'sustainability',
                          event.target.checked
                            ? [...draft.sustainability, option]
                            : draft.sustainability.filter(
                                (item) => item !== option
                              )
                        )
                      }
                    />

                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </section>
          )}
        </form>

        <aside className="producer-image-panel">
          <h2>Imágenes</h2>

          {editing ? (
            <p>
              Las imágenes existentes se conservan. Su administración
              se conectará por separado.
            </p>
          ) : (
            <>
              <p>Puedes agregar hasta 5 imágenes.</p>

              <button
                type="button"
                className="producer-upload-zone"
                onClick={() => fileInput.current?.click()}
              >
                <strong>Subir imagen</strong>
                <small>PNG, JPG o WEBP</small>
              </button>

              <input
                ref={fileInput}
                className="producer-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                onChange={(event) =>
                  chooseImages(event.target.files)
                }
              />

              <div className="producer-image-previews">
                {images.map((image, index) => (
                  <figure key={image.url}>
                    <img
                      src={image.url}
                      alt={`Vista previa ${index + 1}: ${image.name}`}
                    />

                    <figcaption>{image.name}</figcaption>

                    <button
                      type="button"
                      aria-label={`Quitar ${image.name}`}
                      onClick={() =>
                        setImages((current) =>
                          current.filter(
                            (item) => item.url !== image.url
                          )
                        )
                      }
                    >
                      ×
                    </button>
                  </figure>
                ))}
              </div>
            </>
          )}

          <p className="producer-image-hint">
            Las imágenes actuales no se eliminan al guardar los cambios.
          </p>
        </aside>
      </div>

      <div className="producer-form-footer">
        <Link
          className="producer-more-button"
          to="/productor/productos"
        >
          Cancelar
        </Link>

        {editing && (
          <button
            type="button"
            className="producer-primary-button"
            disabled={saving}
            onClick={() => void saveProduct()}
          >
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        )}
      </div>
    </section>
  );
}
