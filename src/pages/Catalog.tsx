import { CatalogProductCard } from '../components/CatalogProductCard';
import { Modal } from '../components/Modal';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Pagination } from '../components/Pagination';
import { getAllProducts, getProduct } from '../api/client';
import type { ProductDetail, ProductQuery } from '../api/client';
import { categories } from '../data/categories';
import { CatalogFilters } from '../components/CatalogFilters';
import { defaultFilters, matchesVariants } from '../data/catalogFilters';
import type { Filters } from '../data/catalogFilters';
import { loadTags } from '../api/useProductTags';

const size = 12;

// Campos de ordenamiento autorizados por GET /products.
const sortParams: Record<
  string,
  Pick<ProductQuery, 'sortBy' | 'sortDirection'>
> = {
  asc: { sortBy: 'finalPrice', sortDirection: 'ASC' },
  desc: { sortBy: 'finalPrice', sortDirection: 'DESC' },
  featured: { sortBy: 'id', sortDirection: 'ASC' },
  new: { sortBy: 'createdAt', sortDirection: 'DESC' },
};

export function Catalog() {

  const { category = '' } = useParams();

  // Reinicia los filtros al cambiar de categoría.
  const [params] = useSearchParams();

  return (
    <CatalogView
      key={category + ':' + params.get('productor')}
      category={category}
    />
  );
}

function CatalogView({ category }: { category: string }) {

  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = Number(params.get('productor'));
  const producerId = Number.isSafeInteger(id) && id > 0 ? id : undefined;
  const producerQuery = producerId ? '?productor=' + producerId : '';
  const [result, setResult] = useState<ProductDetail[] | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(true);
  const [showProducer, setShowProducer] = useState(false);
  const [filters, setFilters] = useState<Filters>(() => ({
    ...defaultFilters,
    offers: params.get('ofertas') === '1',
    attributes:
      params.get('atributo') === 'Reciclado'
        ? ['Reciclado']
        : defaultFilters.attributes,
  }));
  const [draft, setDraft] = useState<Filters>(filters);
  const selected = categories.find((entry) => entry.id === category);
  const categoryId = selected?.apiId;
  const missing = Boolean(category) && categoryId === undefined;
  const sort = filters.sort;
  const needsTags = filters.attributes.length > 0;

  useEffect(() => {

    if (missing) {
      return;
    }

    const controller = new AbortController();

    getAllProducts(
      { categoryId, producerId, size, ...sortParams[sort] },
      controller.signal,
    )
      .then(async (products) => {

        if (needsTags) {
          for (let i = 0; i < products.length; i += 6) {
            if (controller.signal.aborted) {
              return;
            }

            await Promise.all(
              products.slice(i, i + 6).map(async (product) => {

                product.attributes ??= await loadTags(product.id);
              }),
            );
          }
        }

        if (controller.signal.aborted) {
          return;
        }

        setError('');

        setResult(products);

        // La grilla queda disponible mientras llegan las variantes por ID.
        if (categoryId) {
          const enriched: ProductDetail[] = [];

          for (let i = 0; i < products.length; i += 6) {
            if (controller.signal.aborted) {
              return;
            }

            const batch = await Promise.all(
              products.slice(i, i + 6).map(async (product) => {

                const detail = await getProduct(
                  product.id,
                  controller.signal,
                ).catch(() => null);

                return { ...product, details: detail?.details };
              }),
            );

            enriched.push(...batch);
          }

          if (!controller.signal.aborted) {
            setResult(enriched);
          }
        }
      })
      .catch((cause) => {

        if (!controller.signal.aborted) {
          setError(cause.message);
        }
      });

    return () => controller.abort();
  }, [categoryId, producerId, missing, sort, needsTags]);

  function apply(next: Filters) {

    if (next.sort !== sort || needsTags !== Boolean(next.attributes.length)) {
      setResult(null);

      setError('');
    }

    setFilters(next);

    setDraft(next);

    setPage(0);
  }

  function changePage(next: number) {

    setPage(next - 1);

    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  }

  const filtered =
    result?.filter(
      (product) => (!filters.available || product.available) &&
        (!filters.offers || product.finalPrice < product.price) &&
        (filters.maxPrice === defaultFilters.maxPrice ||
          product.finalPrice <= filters.maxPrice) &&
        filters.attributes.every((attribute) => product.attributes?.some(
            (tag) => tag.toLowerCase() === attribute.toLowerCase(),
          ),
        ) &&
        matchesVariants(product, filters),
    ) ?? [];
  const visible = filtered.slice(page * size, (page + 1) * size);

  if (missing) {
    return (
      <EmptyState
        title="Categoría no encontrada"
        description="No pudimos encontrar esa categoría. Puedes elegir otra desde el inicio."
        to="/#categorias"
        action="Ver categorías"
      />
    );
  }

  return (
    <main className="catalog-page redesigned-catalog">
      <nav
        className="breadcrumbs catalog-breadcrumbs"
        aria-label="Ruta de navegación"
      >
        <Link to="/">Home</Link>
        <img src="/img/catalog-figma/caret-right.svg" alt="" />
        <span aria-current="page">{selected?.name ?? 'Productos'}</span>
      </nav>
      <div className="category-hero">
        <div className="catalog-botanical" aria-hidden="true">
          <img
            className="catalog-leaf-left"
            src="/img/home-figma/hero-left.png"
            alt=""
          />
          <img
            className="catalog-leaf-top"
            src="/img/home-figma/hero-top.png"
            alt=""
          />
          <img
            className="catalog-leaf-bottom"
            src="/img/home-figma/hero-top.png"
            alt=""
          />
          <img
            className="catalog-leaf-right"
            src="/img/catalog-figma/leaves-right.png"
            alt=""
          />
        </div>
        <h1 className="category-title">
          {category === 'ropa-y-accesorios'
            ? 'Ropa y Accesorios'
            : (selected?.name ?? 'Todos los productos')}
        </h1>
      </div>
      <div className="catalog-toolbar">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="catalog-filters"
          onClick={() => setOpen(!open)}
        >
          Filtrar <span className="dropdown-chevron" aria-hidden="true" />
        </button>
        <span className="product-count" role="status">
          {result
            ? filtered.length + ' productos'
            : !error && 'Cargando productos…'}
        </span>
      </div>
      <div className="catalog-layout hito-filters-open">
        <div className="catalog-assortment">
          <aside className="catalog-sidebar">
            <div id="catalog-filters" hidden={!open}>
              <CatalogFilters
                products={result ?? []}
                category={category}
                categories={categories}
                draft={draft}
                change={setDraft}
                selectCategory={(slug) => navigate(
                    (slug ? '/productos/' + slug : '/productos') +
                      producerQuery,
                  )
                }
                apply={() => apply(draft)}
                clear={() => {

                  apply(defaultFilters);

                  if (params.has('ofertas') || params.has('atributo')) {
                    navigate(
                      (category ? '/productos/' + category : '/productos') +
                        producerQuery,
                      {
                        replace: true,
                      },
                    );
                  }
                }}
              />
              {category === 'ropa-y-accesorios' && (
                <figure className="catalog-producer">
                  <img
                    src="/img/catalog-figma/camila.png"
                    alt="Camila Rojas trabajando una prenda de lana"
                    loading="lazy"
                  />
                  <figcaption>
                    Hecho artesanalmente por Camila Rojas.
                  </figcaption>
                  <button
                    className="home-button home-button-secondary"
                    type="button"
                    onClick={() => setShowProducer(true)}
                  >
                    Aprender más sobre Camila{' '}
                    <img src="/img/catalog-figma/arrow.svg" alt="" />
                  </button>
                </figure>
              )}
            </div>
          </aside>
          <section className="catalog-products" id="catalog">
            {visible.map((p) => (
              <CatalogProductCard
                key={p.id}
                product={p}
                presentation="catalog"
              />
            ))}
            {error && (
              <div className="catalog-empty" role="alert">
                <h2>No pudimos cargar los productos</h2>
                <p>{error}</p>
              </div>
            )}
            {result && !visible.length && (
              <div className="catalog-empty">
                <h2>No encontramos productos</h2>
                <p>Prueba con otros filtros.</p>
              </div>
            )}
            {result && (
              <Pagination
                page={page + 1}
                pages={Math.ceil(filtered.length / size)}
                onChange={changePage}
                label="Páginas de productos"
              />
            )}
          </section>
        </div>
      </div>
      <section className="section reviews">
        <h2 className="section-title">Reseñas de nuestros clientes</h2>
        <div className="review-row">
          {[
            'Excelente calidad y despacho rápido. Se nota el cuidado en cada detalle.',
            'Me encantó conocer el impacto positivo de mi compra.',
            'Diseño precioso, cómodo y producido localmente.',
            'Muy buena presentación y una compra práctica para el día a día.',
          ].map((text) => (
            <article key={text}>
              <strong>Reseña de ejemplo</strong>
              <div
                className="catalog-review-stars"
                role="img"
                aria-label="5 de 5 estrellas"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <img
                    key={star}
                    src="/img/catalog-figma/review-star.svg"
                    alt=""
                  />
                ))}
              </div>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      {showProducer && (
        <Modal
          title="Camila Rojas · Origen Textil"
          onClose={() => setShowProducer(false)}
        >
          <p>
            Camila elabora prendas de algodón orgánico y fibras naturales en
            Origen Textil, su emprendimiento de moda consciente.
          </p>
        </Modal>
      )}
    </main>
  );
}
