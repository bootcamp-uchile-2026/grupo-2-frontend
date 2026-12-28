import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCategories, getProducts, getManagedProduct, updateManagedProduct } from '../api/client';
import type { ApiCategory, ApiProduct, Page, ManagedProduct } from '../api/client';
import { ProductImage } from '../components/ProductImage';
import { Pagination } from '../components/Pagination';
import { useAccount } from '../store/account';
import { productCategorySlugs } from '../data/categories';
import { productUrl } from '../data/products';

const PAGE_SIZE = 10;

type AvailabilityFilter = 'all' | 'published' | 'out' | 'unavailable';

function money(value: number) {

  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(value);
}

function statusOf(product: ApiProduct) {

  if (!product.available) {
    return { label: 'No disponible', className: 'unavailable' };
  }

  if (product.stock <= 0) {
    return { label: 'Sin stock', className: 'out' };
  }

  return { label: 'Publicado', className: 'published' };
}

export function ProducerProducts() {

  const { user } = useAccount();
  const producerId = user?.role === 'PRODUCER' ? user.producerId : null;

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedProduct, setSelectedProduct] = useState<ManagedProduct | null>(
    null,
  );
  const [modalLoading, setModalLoading] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {

    if (producerId == null) {
      return;
    }

    const controller = new AbortController();

    getCategories(
      { page: 0, size: 100, sortBy: 'name', sortDirection: 'ASC' },
      controller.signal,
    )
      .then((result) => {

        if (!controller.signal.aborted) {
          setCategories(result.content);
        }
      })
      .catch(() => {
        // El catálogo puede funcionar aunque falle el selector.
      });

    return () => controller.abort();
  }, [producerId]);

  useEffect(() => {

    if (producerId == null) {
      setLoading(false);

      return;
    }

    const controller = new AbortController();

    setLoading(true);

    getProducts(
      {
        page,
        size: PAGE_SIZE,
        producerId,
        search: search.trim() || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        sortBy: 'name',
        sortDirection: 'ASC',
      },
      controller.signal,
    )
      .then((result: Page<ApiProduct>) => {

        if (!controller.signal.aborted) {
          setProducts(result.content);

          setPages(result.totalPages);

          setError('');
        }
      })
      .catch((cause: unknown) => {

        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'No pudimos cargar tus productos.',
          );
        }
      })
      .finally(() => {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [producerId, page, search, categoryId]);

  const visibleProducts = products.filter((product) => {

    if (availability === 'published') {
      return product.available && product.stock > 0;
    }

    if (availability === 'out') {
      return product.stock <= 0;
    }

    if (availability === 'unavailable') {
      return !product.available;
    }

    return true;
  });

  async function openStatusModal(product: ApiProduct) {

    if (producerId == null) {
      return;
    }

    setModalLoading(true);

    setActionError('');

    setSelectedProduct(null);

    try {
      const managedProduct = await getManagedProduct(producerId, product.id);

      setSelectedProduct(managedProduct);
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos consultar el estado del producto.',
      );
    } finally {
      setModalLoading(false);
    }
  }

  async function confirmStatusChange() {

    if (producerId == null || !selectedProduct) {
      return;
    }

    setSavingStatus(true);

    setActionError('');

    try {
      const updatedProduct = await updateManagedProduct(
        producerId,
        selectedProduct.id,
        {
          name: selectedProduct.name,
          description: selectedProduct.description,
          price: selectedProduct.price,
          stock: selectedProduct.stock,
          co2Avoided: selectedProduct.co2Avoided,
          sustainabilityAttributeIds:
            selectedProduct.sustainabilityAttributeIds,
          ...(selectedProduct.details
            ? { details: selectedProduct.details }
            : {}),
          isActive: !selectedProduct.isActive,
        } as Parameters<typeof updateManagedProduct>[2] & {
          isActive: boolean;
        },
      );

      setProducts((current) => current.map((product) => product.id === updatedProduct.id
            ? { ...product, available: updatedProduct.available }
            : product,
        ),
      );

      setSelectedProduct(null);
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos actualizar el estado del producto.',
      );
    } finally {
      setSavingStatus(false);
    }
  }

  if (user?.role !== 'PRODUCER' || producerId == null) {
    return (
      <section className="producer-notice" role="status">
        <h1>Mis productos</h1>
        <p>
          Inicia sesión con una cuenta de productor vinculada para administrar
          tu catálogo.
        </p>
        <Link className="producer-primary-button" to="/acceso">
          Ir a iniciar sesión
        </Link>
      </section>
    );
  }

  return (
    <section className="producer-products-page">
      <div className="producer-page-heading">
        <div>
          <h1>Mis Productos</h1>
          <p>Administra tu catálogo y mantén tu información al día.</p>
        </div>

        <Link
          className="producer-primary-button"
          to="/productor/productos/nuevo"
        >
          Nuevo Producto <span aria-hidden="true">＋</span>
        </Link>
      </div>

      <div className="producer-filters">
        <label>
          Buscar productos
          <input
            type="search"
            value={search}
            placeholder="Buscar por nombre o código"
            onChange={(event) => {

              setSearch(event.target.value);

              setPage(0);
            }}
          />
        </label>

        <label>
          Estado
          <select
            value={availability}
            onChange={(event) => {

              setAvailability(event.target.value as AvailabilityFilter);

              setPage(0);
            }}
          >
            <option value="all">Todos</option>
            <option value="published">Publicado</option>
            <option value="out">Sin stock</option>
            <option value="unavailable">No disponible</option>
          </select>
        </label>

        <label>
          Categoría
          <select
            value={categoryId}
            onChange={(event) => {

              setCategoryId(event.target.value);

              setPage(0);
            }}
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="producer-error" role="alert">
          {error}
        </p>
      )}

      <div className="producer-table-wrap">
        <table className="producer-table">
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
            {loading && (
              <tr>
                <td colSpan={5} className="producer-table-message">
                  Cargando productos…
                </td>
              </tr>
            )}

            {!loading && !error && visibleProducts.length === 0 && (
              <tr>
                <td colSpan={5} className="producer-table-message">
                  No encontramos productos con esos filtros.
                </td>
              </tr>
            )}

            {!loading &&
              visibleProducts.map((product) => {

                const status = statusOf(product);

                return (
                  <tr key={product.id}>
                    <td>
                      <div className="producer-product-cell">
                        <ProductImage
                          name={product.name}
                          productId={product.id}
                          fileId={product.primaryImageFileId}
                        />
                        <div>
                          <strong>{product.name}</strong>
                          <small>ID{product.id}</small>
                        </div>
                      </div>
                    </td>

                    <td>{money(product.finalPrice)}</td>
                    <td>{product.stock}</td>

                    <td>
                      <span className={`producer-status ${status.className}`}>
                        {status.label}
                      </span>
                    </td>

                    <td>
                      <div className="producer-row-actions">
                        <Link
                          className="producer-edit-button"
                          to={`/productor/productos/${product.id}/editar`}
                        >
                          Editar <span aria-hidden="true">↗</span>
                        </Link>

                        <Link
                          className="producer-more-button"
                          to={productUrl({
                            name: product.name,
                            department:
                              productCategorySlugs[product.categoryId] ??
                              'alimentos',
                            productId: product.id,
                          })}
                        >
                          Más <span aria-hidden="true">⊙</span>
                        </Link>

                        <button
                          type="button"
                          className="producer-more-button"
                          onClick={() => openStatusModal(product)}
                          disabled={modalLoading}
                        >
                          Cambiar estado
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page + 1}
        pages={pages}
        onChange={(nextPage: number) => setPage(nextPage - 1)}
        label="Páginas de mis productos"
      />

      <p className="producer-data-note">
        El estado de la tabla se deriva de la disponibilidad y el stock
        informados por Backend.
      </p>

      {modalLoading && (
        <div className="producer-modal-backdrop">
          <div className="producer-modal" role="status">
            Consultando estado del producto…
          </div>
        </div>
      )}

      {selectedProduct && (
        <div className="producer-modal-backdrop">
          <section
            className="producer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="producer-status-title"
          >
            <h2 id="producer-status-title">Cambiar estado del producto</h2>

            <p>
              ¿Quieres {selectedProduct.isActive ? 'desactivar' : 'activar'}{' '}
              <strong>{selectedProduct.name}</strong>?
            </p>

            <p>
              {selectedProduct.isActive
                ? 'El producto dejará de estar activo en el catálogo.'
                : 'El producto volverá a estar activo en el catálogo.'}
            </p>

            {actionError && (
              <p className="producer-error" role="alert">
                {actionError}
              </p>
            )}

            <div className="producer-modal-actions">
              <button
                type="button"
                className="producer-more-button"
                onClick={() => {

                  setSelectedProduct(null);

                  setActionError('');
                }}
                disabled={savingStatus}
              >
                Cancelar
              </button>

              <button
                type="button"
                className="producer-primary-button"
                onClick={confirmStatusChange}
                disabled={savingStatus}
              >
                {savingStatus ? 'Guardando…' : 'Confirmar'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
