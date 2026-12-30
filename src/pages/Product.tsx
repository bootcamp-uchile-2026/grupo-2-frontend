import { GreenFootprint } from '../components/GreenFootprint';
import { findHitoProduct, hitoAsset } from '../data/hito3';
import { ProductImage } from '../components/ProductImage';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { products, localProductName, money, productAttributes, variantOptions } from '../data/products';
import { useCart } from '../store/cart';
import { useProductTags } from '../api/useProductTags';
import { EcoTags } from '../components/EcoTags';
import { EmptyState } from '../components/EmptyState';
import { categories, productCategorySlugs } from '../data/categories';
import { getProduct } from '../api/client';
import type { ProductDetail } from '../api/client';

const swatches: Record<string, string> = {
  negro: '#100c0b',
  blanco: '#fff',
  verde: '#285f40',
  rojo: '#ab3328',
  azul: '#355771',
  natural: '#f3efea',
  gris: '#999',
  amarillo: '#e6b14f',
  rosa: '#efb6bf',
};

export function Product() {

  const [params] = useSearchParams();
  const { category } = useParams();
  const name = params.get('name') || 'Polera Aurora';
  const id = params.get('id');

  return id === null ? (
    <ProductView key={category + '/' + name} />
  ) : (
    <CatalogProductView
      key={category + '/' + name + '/' + id}
      id={Number(id)}
      name={name}
      category={category}
    />
  );
}

function CatalogProductView({ id, name, category, }: { id: number; name: string; category?: string; }) {

  const [product, setProduct] = useState<ProductDetail | null>();
  const [error, setError] = useState('');

  useEffect(() => {

    const controller = new AbortController();

    getProduct(id, controller.signal)
      .then((entry) => {

        if (controller.signal.aborted) {
          return;
        }

        setProduct(
          entry.id === id && productCategorySlugs[entry.categoryId] === category
            ? entry
            : null,
        );
      })
      .catch((cause) => {

        if (!controller.signal.aborted) {
          setError(cause.message);
        }
      });

    return () => controller.abort();
  }, [id, name, category]);

  if (error) {
    return (
      <main className="product-view">
        <p role="alert">{error}</p>
      </main>
    );
  }

  if (product === undefined) {
    return (
      <main className="product-view">
        <p role="status">Cargando producto…</p>
      </main>
    );
  }

  if (!product) {
    return (
      <EmptyState
        title="Producto no encontrado"
        description="Este producto ya no aparece en el catálogo."
      />
    );
  }

  return <ProductView remote={product} />;
}

function ProductView({ remote }: { remote?: ProductDetail }) {

  const [params] = useSearchParams(),
    navigate = useNavigate();
  const cart = useCart((state) => state.cart);
  const setCart = useCart((state) => state.setCart);
  const add = useCart((state) => state.add);
  const notify = useCart((state) => state.notify);
  const { category = 'ropa-y-accesorios' } = useParams();
  const selectedCategory = categories.find((item) => item.id === category);
  const name = remote?.name ?? (params.get('name') || 'Polera Aurora');
  const localName = localProductName(name);
  const product = remote
    ? undefined
    : products.find((p) => p.name === localName);
  const details = remote ? undefined : findHitoProduct(localName);
  const productTags = useProductTags(
    remote?.id,
    remote ? remote.attributes : productAttributes(localName),
  );
  const montana = details?.image === 'montana';
  const available = remote?.available ?? details?.available ?? true;
  const rating = remote ? remote.rating : (details?.rating ?? 4.5);
  const discount = remote?.discountPercentage ?? product?.discount;
  const gallery = montana
    ? [1, 2, 3, 4].map((index) => hitoAsset(`montana-${index}.png`))
    : [];
  const images = [
    ...new Set(
      [remote?.primaryImageFileId, ...(remote?.imageFileIds ?? [])].filter(
        (id): id is string => !!id,
      ),
    ),
  ];
  const [photo, setPhoto] = useState<string>();

  const isClothing = category === 'ropa-y-accesorios';
  const colors = variantOptions(
    remote?.details?.color || product?.color || 'Natural',
  );
  const sizes = variantOptions(
    remote?.details?.size || product?.size || 'Única',
  );
  const price =
    remote?.finalPrice ??
    product?.price ??
    (name === 'Bolsa reutilizable' ? 8990 : 13990);
  const edit = params.has('edit') ? Number(params.get('edit')) : -1;
  const item =
    cart[edit]?.name === name && cart[edit]?.productId === remote?.id
      ? cart[edit]
      : undefined;
  const initialColor =
    colors.find(
      (value) => value.toLowerCase() === item?.color?.toLowerCase(),
    ) || (colors.length === 1 ? colors[0] : '');
  const [color, setColor] = useState(initialColor),
    [size, setSize] = useState(
      sizes.find(
        (value) => value.toLowerCase() === item?.size?.toLowerCase(),
      ) || (sizes.length === 1 ? sizes[0] : ''),
    ),
    [qty, setQty] = useState(item?.qty || 1),
    [tab, setTab] = useState('materiales');

  function submit() {

    if (!available) {
      return;
    }

    if (!color || !size) {
      notify(
        isClothing ? 'Selecciona color y talla' : 'Selecciona una presentación',
      );

      return;
    }

    if (item) {
      setCart((current) => current.map((p, i) => (i === edit ? { ...p, color, size, qty } : p)),
      );

      navigate('/carrito');
    } else {
      add(
        {
          name,
          productId: remote?.id,
          category,
          fileId: remote?.primaryImageFileId,
          originalPrice: remote?.price,
          price,
          color,
          size,
          co2Avoided: remote?.co2Avoided ?? details?.co2Avoided,
          greenPoints: remote?.greenPoints ?? details?.greenPoints,
        },
        qty,
      );
    }
  }

  if ((!remote && ((!product && name !== 'Bolsa reutilizable') || (product && product.department !== category))) || !selectedCategory) {
    return (
      <EmptyState
        title="Producto no encontrado"
        description="El producto que buscas no está disponible. Revisa nuestro catálogo para encontrar otra opción."
      />
    );
  }

  return (
    <>
      <title>{name + ' | Buen Origen'}</title>
      <div className="breadcrumbs product-path">
        <Link to="/">Home</Link> ›{' '}
        <Link to={`/productos/${category}`}>{selectedCategory?.name}</Link> ›{' '}
        <strong>{name}</strong>
      </div>
      <main className="product-view">
        <section className="product-main">
          <div className="gallery">
            <div className="thumbs">
              {images.length > 0 &&
                images.map((id, i) => (
                  <button
                    key={id}
                    className="thumb"
                    type="button"
                    aria-label={`Ver foto ${i + 1} de ${name}`}
                    aria-pressed={(photo ?? images[0]) === id}
                    onClick={() => setPhoto(id)}
                  >
                    <ProductImage name={name} fileId={id} />
                  </button>
                ))}
              {montana &&
                [hitoAsset('montana.png'), ...gallery].map((image, i) => (
                  <button
                    key={image}
                    type="button"
                    className="thumb"
                    aria-label={`Ver foto ${i + 1} de ${name}`}
                    aria-pressed={(photo ?? hitoAsset('montana.png')) === image}
                    onClick={() => setPhoto(image)}
                  >
                    <img src={image} alt="" />
                  </button>
                ))}
            </div>
            <ProductImage
              key={photo ?? name}
              source={remote ? undefined : photo}
              category={remote ? category : undefined}
              productId={remote?.id}
              fileId={photo ?? images[0]}
              name={name}
              className={montana ? 'main-image hito-montana' : 'main-image'}
              priority
            />
          </div>
          <div className="product-info">
            <h1 className="product-name">{name}</h1>
            <div className="price">
              {money(price)}{' '}
              {remote && remote.price > price && (
                <del className="product-original-price">
                  {money(remote.price)}
                </del>
              )}
              {!!discount && (
                <span className="card-discount">−{discount}%</span>
              )}
            </div>
            <EcoTags tags={productTags} />
            <div className="product-options">
              {(isClothing || sizes.length > 1) && (
                <div
                  role="group"
                  aria-label={isClothing ? 'Talla' : 'Presentación'}
                >
                  {sizes.map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={size === v}
                      onClick={() => setSize(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
              {colors.length > 1 && (
                <div role="group" aria-label={isClothing ? 'Color' : 'Acabado'}>
                  {colors.map((v) => {

                    const tone = swatches[v.toLowerCase()];

                    return (
                      <button
                        key={v}
                        type="button"
                        aria-label={v}
                        title={v}
                        aria-pressed={color === v}
                        onClick={() => setColor(v)}
                        className={tone ? 'swatch' : ''}
                        style={{ backgroundColor: tone }}
                      >
                        {!tone && v}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="quantity">
              <button
                aria-label="Disminuir cantidad"
                onClick={() => setQty(Math.max(1, qty - 1))}
              >
                −
              </button>
              <span>{qty}</span>
              <button
                aria-label="Aumentar cantidad"
                onClick={() => setQty(qty + 1)}
              >
                +
              </button>
            </div>

            <GreenFootprint
              items={[
                {
                  name,
                  price,
                  color,
                  size,
                  qty,
                  co2Avoided: remote?.co2Avoided,
                  greenPoints: remote?.greenPoints,
                },
              ]}
            />
            {!item && available && (
              <button
                className="btn buy-now"
                onClick={() => {

                  submit();

                  if (color && size) {
                    navigate('/carrito');
                  }
                }}
              >
                Comprar ahora
              </button>
            )}
            <button
              className="btn add-product"
              disabled={!available}
              onClick={submit}
            >
              {!available ? (
                'Producto no disponible'
              ) : item ? (
                'Actualizar carrito'
              ) : (
                <>
                  Añadir a carrito{' '}
                  <img
                    src="/img/final-figma/cart.svg"
                    alt=""
                    width="16"
                    height="16"
                  />
                </>
              )}
            </button>
          </div>
        </section>
        <section className="tabs">
          <h2>Conoce lo que hay detrás de tu producto</h2>
          <p>Cada elección cuenta. Descubre el impacto de la tuya.</p>
          <div className="tab-list">
            {[
              'sustentabilidad',
              'materiales',
              'elaboracion',
              'valoraciones',
            ].map((t) => (
              <button
                aria-pressed={tab === t}
                key={t}
                className={`tab${tab === t ? ' active' : ''}`}
                onClick={() => setTab(t)}
              >
                {t === 'elaboracion'
                  ? 'Elaboración'
                  : t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <div className="tab-panel" hidden={tab !== 'sustentabilidad'}>
            <h2>Sustentabilidad</h2>
            {productTags.length ? (
              <ul>
                {productTags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            ) : (
              <p>Información de sustentabilidad no disponible.</p>
            )}
          </div>
          <div className="tab-panel" hidden={tab !== 'materiales'}>
            <h2>Materiales con propósito</h2>
            <p>
              {product
                ? `Material principal: ${product.material}. Presentación: ${product.size}.`
                : remote
                  ? remote.details?.material ||
                    'Información de materiales no disponible.'
                  : 'Diseño pensado para reutilizar.'}
            </p>
          </div>
          <div className="tab-panel" hidden={tab !== 'elaboracion'}>
            <h2>Elaboración</h2>
            {product?.description && <p>{product.description}</p>}
            <p>
              {remote?.description ||
                product?.production ||
                (remote
                  ? 'Información de elaboración no disponible.'
                  : 'Producto reutilizable para el uso cotidiano.')}
            </p>
          </div>
          <div className="tab-panel" hidden={tab !== 'valoraciones'}>
            <div className="rating-content">
              <div>
                <div className="rating-score">
                  {rating ?? 'Sin valoraciones'}
                </div>
                <div
                  className="stars"
                  style={{ textAlign: 'center', fontSize: 28 }}
                >
                  {rating !== null &&
                    '★'.repeat(Math.floor(rating)) +
                      '☆'.repeat(5 - Math.floor(rating))}
                </div>
                <p>Calificación sustentable</p>
              </div>
              <div>
                {!remote &&
                  (!details || montana) &&
                  [
                    isClothing
                      ? 'Muy cómoda y con excelente terminación. La información de impacto es clara.'
                      : 'Buena calidad y presentación. El producto cumple con lo que esperaba.',
                    isClothing
                      ? 'El calce es preciso y el material se siente durable y agradable.'
                      : 'Buena presentación y muy práctico para el uso cotidiano.',
                  ].map((text) => (
                    <article className="review-item" key={text}>
                      <div className="avatar">●</div>
                      <p>{text}</p>
                      <div className="stars">★★★★★</div>
                    </article>
                  ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
