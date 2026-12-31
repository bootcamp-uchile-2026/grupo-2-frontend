import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { categories } from '../../data/categories';
import { useAccount } from '../../store/account';
import { selectCartCount, useCart } from '../../store/cart';

export function Header({ openCart }: { openCart: () => void }) {

  const count = useCart(selectCartCount);
  const [announcementOpen, setAnnouncementOpen] = useState(true);
  const [categoryMenu, setCategoryMenu] = useState(false);
  const location = useLocation();
  const { user } = useAccount();
  const accountPath = user ? '/mi-cuenta/compras' : '/acceso';

  const accessHeader = ['/acceso', '/recuperar-cuenta'].includes(
    location.pathname,
  );
  const guestHome =
    !user &&
    (accessHeader ||
      location.pathname === '/' ||
      location.pathname.startsWith('/nuestros-productores') ||
      ['/carrito', '/checkout'].includes(location.pathname) ||
      /^\/productos(?:\/[^/]+){0,2}$/.test(location.pathname));
  const compactSearch = Boolean(user);
  const iconPath = compactSearch
    ? '/img/figma/header-signed-'
    : '/img/figma/header-img';
  const searchForm = (
    <form className="header-search" action="/buscar" role="search">
      <input
        name="q"
        type="search"
        aria-label="Buscar productos"
        placeholder="Buscar productos"
        required
        defaultValue={new URLSearchParams(location.search).get('q') ?? ''}
        key={location.key}
      />
      <button type="submit" className="icon-button" aria-label="Buscar">
        <img
          src={
            guestHome
              ? '/img/home-figma/header-search.svg'
              : iconPath + 'IconixtoLinearSearch.svg'
          }
          alt=""
        />
      </button>
    </form>
  );

  return (
    <div
      className={
        user
          ? 'site-navigation signed-in'
          : accessHeader
            ? 'site-navigation home-navigation access-navigation'
            : guestHome
              ? 'site-navigation home-navigation'
              : 'site-navigation'
      }
    >
      {announcementOpen && (
        <div className="announcement-bar">
          <p>
            {compactSearch
              ? 'Regístrate con nosotros, ¡regalamos puntos verdes al iniciar sesión!'
              : '¡Regístrate en nuestra web y obtén puntos verdes de bienvenida!'}
          </p>
          {guestHome && (
            <img
              className="home-announcement-leaf"
              src="/img/home-figma/header-leaf.svg"
              alt=""
            />
          )}
          <button
            aria-label="Cerrar anuncio"
            onClick={() => setAnnouncementOpen(false)}
          >
            <img
              src={
                guestHome
                  ? '/img/home-figma/header-close.svg'
                  : iconPath + 'IconixtoSolidClose.svg'
              }
              alt=""
            />
          </button>
        </div>
      )}
      <header className="site-header">
        <Link className="logo" to="/" aria-label="Buen Origen, inicio">
          <img
            className="figma-brand"
            src={
              compactSearch
                ? '/img/figma/login-imgLogoCompletoBuenOrigen2.png'
                : '/img/hito3/logo-white.png'
            }
            alt="Buen Origen"
          />
        </Link>
        <nav className="main-nav">
          <div
            className={`nav-group${categoryMenu ? ' expanded' : ''}`}
            onBlur={(event) => {

              if (!event.currentTarget.contains(event.relatedTarget)) {
                setCategoryMenu(false);
              }
            }}
            onKeyDown={(event) => {

              if (event.key === 'Escape') {
                setCategoryMenu(false);
              }
            }}
          >
            <button
              className="nav-trigger"
              aria-expanded={categoryMenu}
              aria-controls="category-menu"
              onClick={() => setCategoryMenu(!categoryMenu)}
            >
              Categorías
            </button>
            <div className="dropdown" id="category-menu" inert={!categoryMenu}>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/productos/${category.id}`}
                  onClick={() => setCategoryMenu(false)}
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </div>
          <Link to="/nuestros-productores">Nuestros Productores</Link>
          <Link to="/#huella-verde">¿Qué es tu Huella Verde?</Link>
          <Link to="/#blog">Blog</Link>
        </nav>
        <div className="header-actions">
          {compactSearch ? (
            <details className="signed-in-search" key={location.key}>
              <summary className="icon-button" aria-label="Buscar productos">
                <img
                  src={
                    guestHome
                      ? '/img/home-figma/header-search.svg'
                      : iconPath + 'IconixtoLinearSearch.svg'
                  }
                  alt=""
                />
              </summary>
              {searchForm}
            </details>
          ) : (
            searchForm
          )}
          {user ? (
            <>
              <Link
                className="account-greeting-button"
                to={accountPath}
                aria-label="Mi cuenta"
                aria-current={
                  location.pathname === accountPath ? 'page' : undefined
                }
              >
                ¡Hola {user.name}!
              </Link>
              <Link className="header-points" to="/mi-cuenta/puntos-verdes">
                <img src={iconPath + 'IconixtoLinearLeaf.svg'} alt="" />
                <span>
                  Tienes: {user.points.toLocaleString('es-CL')} Puntos Verdes
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                className="icon-button"
                to="/favoritos"
                aria-label="Productos favoritos"
              >
                <img
                  src={
                    accessHeader
                      ? '/img/figma/header-access-IconixtoLinearHeart2.svg'
                      : guestHome
                        ? '/img/home-figma/header-heart.svg'
                        : '/img/figma/header-imgIconixtoLinearHeart2.svg'
                  }
                  alt=""
                />
              </Link>
            </>
          )}
          <button
            type="button"
            className="icon-button cart-trigger"
            aria-label="Carrito"
            onClick={openCart}
          >
            <img
              src={
                guestHome
                  ? '/img/home-figma/header-cart.svg'
                  : iconPath + 'IconixtoLinearCart.svg'
              }
              alt=""
            />
            {count > 0 && <span className="cart-badge">{count}</span>}
          </button>
          {!user && (
            <Link
              className="icon-button account-trigger"
              to={accountPath}
              aria-label="Iniciar sesión"
              aria-current={
                location.pathname === accountPath ? 'page' : undefined
              }
            >
              <img
                className="account-default-icon"
                src={
                  guestHome
                    ? '/img/home-figma/header-user.svg'
                    : '/img/figma/header-imgIconixtoLinearUser.svg'
                }
                alt=""
              />
              <img
                className="account-active-icon"
                src="/img/figma/header-imgIconixtoSolidUser.svg"
                alt=""
              />
            </Link>
          )}
        </div>
      </header>
    </div>
  );
}
