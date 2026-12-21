import { GreenFootprint } from './GreenFootprint';
import { CartOptions } from './CartOptions';
import { ProductImage } from './ProductImage';
import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header/Header';
import { Footer } from './Footer';
import { selectCartCount, selectCartSubtotal, selectCartTotal, useCart } from '../store/cart';
import { money, products, quickSelection } from '../data/products';
import { AuthForm } from './AuthForm';
import { Modal } from './Modal';

export function Layout({ layer, setLayer, }: { layer: string; setLayer: (layer: string) => void; }) {

  const cart = useCart((state) => state.cart);
  const setCart = useCart((state) => state.setCart);
  const count = useCart(selectCartCount);
  const total = useCart(selectCartTotal);
  const subtotal = useCart(selectCartSubtotal);
  const add = useCart((state) => state.add);
  const message = useCart((state) => state.message);
  const notify = useCart((state) => state.notify);
  const location = useLocation();

  useEffect(() => {

    setLayer('');

    document.body.classList.toggle('home-page', location.pathname === '/');

    if (location.hash) {
      requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    } else {
      window.scrollTo(0, 0);
    }
  }, [location, setLayer]);

  return (
    <>
      <div className="site">
        <Header openCart={() => setLayer('cart')} />
        <Outlet />
        {!['/acceso', '/recuperar-cuenta'].includes(location.pathname) && (
          <Footer />
        )}
      </div>
      {layer === 'cart' && (
        <Modal title={`Tu carrito (${count})`} onClose={() => setLayer('')}>
          <div className="drawer-content final-cart-drawer">
            {cart.length ? (
              cart.map((p, i) => (
                <article className="drawer-item" key={i}>
                  <ProductImage
                    name={p.name}
                    category={p.category}
                    productId={p.productId}
                    fileId={p.fileId}
                  />
                  <div>
                    <strong>{p.name}</strong>
                    <p>Producto sustentable de producción local.</p>
                    <CartOptions index={i} />
                    <div className="drawer-item-controls">
                      <strong>{money(p.price * p.qty)}</strong>
                      <div className="quantity">
                        <button
                          aria-label={'Disminuir cantidad de ' + p.name}
                          disabled={p.qty <= 1}
                          onClick={() => setCart((current) => current.map((item, index) => index === i
                                  ? { ...item, qty: Math.max(1, item.qty - 1) }
                                  : item,
                              ),
                            )
                          }
                        >
                          −
                        </button>
                        <span>{p.qty}</span>
                        <button
                          aria-label={'Aumentar cantidad de ' + p.name}
                          onClick={() => setCart((current) => current.map((item, index) => index === i
                                  ? { ...item, qty: item.qty + 1 }
                                  : item,
                              ),
                            )
                          }
                        >
                          +
                        </button>
                      </div>
                      <button
                        className="text-link"
                        aria-label={'Eliminar ' + p.name}
                        onClick={() => {

                          setCart((current) => current.filter((_, index) => index !== i),
                          );

                          notify(p.name + ' se eliminó del carrito');
                        }}
                      >
                        <img src="/img/final-figma/trash.svg" alt="" />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="drawer-empty">
                <h3>Tu carrito está vacío</h3>
                <p>Agrega un producto para comenzar tu compra.</p>
              </div>
            )}
            {cart.length > 0 && (
              <>
                <GreenFootprint items={cart} compact />
                <div className="final-drawer-summary">
                  <div className="summary-row">
                    <span>Subtotal</span>
                    <strong>{money(subtotal)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Descuentos</span>
                    <strong>−{money(subtotal - total)}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Envío</span>
                    <span>Se calcula al finalizar</span>
                  </div>
                  <div className="summary-row summary-total">
                    <span>Total</span>
                    <strong>{money(total)}</strong>
                  </div>
                </div>
              </>
            )}
            <Link
              className="btn drawer-primary-action"
              to="/carrito"
              onClick={() => setLayer('')}
            >
              Ir a pagar
            </Link>
            <button
              className="text-link final-continue"
              onClick={() => setLayer('')}
            >
              Seguir comprando
            </button>
            <section className="drawer-recommendations">
              <h2>Recomendados</h2>
              <div
                className="recommendation-carousel"
                tabIndex={0}
                role="region"
                aria-label="Productos recomendados"
              >
                {products.slice(6, 10).map((p) => (
                  <article className="recommendation" key={p.name}>
                    <ProductImage name={p.name} />
                    <div>
                      <strong>{p.name}</strong>
                      <p>Diseño local con materiales responsables.</p>
                      <p>{money(p.price)}</p>
                      <button
                        className="btn"
                        onClick={() => add(quickSelection(p))}
                      >
                        Agregar al carrito
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </Modal>
      )}
      {layer === 'auth' && (
        <Modal title="Acceso a tu cuenta" onClose={() => setLayer('')}>
          <div className="access-content">
            <AuthForm
              key={location.pathname}
              destination={
                location.pathname === '/carrito'
                  ? '/checkout'
                  : location.pathname
              }
              guest={location.pathname === '/carrito'}
            />
          </div>
        </Modal>
      )}
      <div className={`toast${message ? ' show' : ''}`} role="status">
        {message}
      </div>
    </>
  );
}
