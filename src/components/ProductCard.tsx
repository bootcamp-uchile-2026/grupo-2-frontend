import { useProductTags } from '../api/useProductTags';
import { EcoTags } from './EcoTags';
import { Link, useNavigate } from 'react-router-dom';
import { ProductImage } from './ProductImage';
import { findHitoProduct, hitoAsset } from '../data/hito3';
import { localProductName, money, productAttributes, productUrl, quickSelection } from '../data/products';
import type { Product } from '../data/products';
import { useCart } from '../store/cart';
import type { CartItem } from '../store/cart';
import { useFavorites } from '../store/favorites';

type CardProps = {
  name: string;
  price: number;
  originalPrice?: number;
  presentation?: 'home' | 'catalog';
  href?: string;
  category?: string;
  fileId?: string | null;
  available: boolean;
  rating: number | null;
  discount?: number;
  attributes?: string[];
  selection: Omit<CartItem, 'qty'>;
};

export function ShopCard({ name, price, originalPrice, presentation, href = productUrl({ name }), category, fileId, available, rating, discount, attributes, selection, }: CardProps) {

  const add = useCart((state) => state.add);
  const favorite = useFavorites((state) => state.names.includes(name));
  const toggle = useFavorites((state) => state.toggle);
  const badges = useProductTags(selection.productId, attributes);
  const navigate = useNavigate();

  const Heading = presentation === 'home' ? 'h3' : 'h2';
  const stars = Math.max(0, Math.min(5, Math.round(rating ?? 0)));

  return (
    <article className={`catalog-product shop-card hito-card home-shelf-card`}>
      <div
        className={`hito-card-media${category || !findHitoProduct(localProductName(name)) ? ' hito-card-photo' : ''}`}
      >
        <Link to={href} aria-label={name}>
          <ProductImage
            name={name}
            category={category}
            productId={selection.productId}
            fileId={fileId}
          />
        </Link>
        <button
          type="button"
          className="favorite-toggle"
          aria-label={`Guardar ${name} en favoritos`}
          aria-pressed={favorite}
          onClick={() => toggle(name)}
        >
          <img src={'/img/home-figma/heart.svg'} alt="" />
        </button>
        {!available && (
          <span className="home-card-stock">Producto no disponible</span>
        )}
      </div>
      <div className="hito-card-heading">
        <Heading>
          <Link to={href}>{name}</Link>
        </Heading>
        {rating !== null && (
          <span
            className="hito-stars"
            role="img"
            aria-label={`${rating} de 5 estrellas`}
          >
            {Array.from({ length: 5 }, (_, i) => (
              <img
                key={i}
                src={
                  i < stars
                    ? '/img/home-figma/star.svg'
                    : hitoAsset(i < stars ? 'star.svg' : 'star-empty.svg')
                }
                alt=""
              />
            ))}
          </span>
        )}
      </div>
      <p className="card-price">
        {money(price)}
        {originalPrice !== undefined && originalPrice > price && (
          <del>{money(originalPrice)}</del>
        )}
        {!!discount && <span className="card-discount">−{discount}%</span>}
      </p>
      <EcoTags tags={badges} />
      <button
        className="home-button home-card-add"
        type="button"
        disabled={!available}
        onClick={() => {

          if (category === 'ropa-y-accesorios') {
            navigate(href);
          } else {
            add(selection);
          }
        }}
        aria-label={
          available ? 'Añadir ' + name + ' al carrito' : name + ' no disponible'
        }
      >
        {available ? 'Añadir a carrito' : 'Avísame cuando llegue'}{' '}
        {!available && (
          <svg
            width="14"
            height="14"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M2 15l2-3V8a6 6 0 0 1 12 0v4l2 3zM8 16a2 2 0 0 0 4 0z" />
          </svg>
        )}
        {available && <img src="/img/home-figma/cart.svg" alt="" />}
      </button>
    </article>
  );
}

export function ProductCard({ product }: { product: Product }) {

  const details = findHitoProduct(product.name);

  return (
    <ShopCard
      name={product.name}
      price={product.price}
      available={details?.available ?? true}
      rating={details?.rating ?? null}
      discount={product.discount}
      attributes={productAttributes(product.name)}
      selection={quickSelection(product)}
    />
  );
}
