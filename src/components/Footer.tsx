import { Link, useLocation } from 'react-router-dom';

export function Footer() {

  const pathname = useLocation().pathname;
  const home =
    pathname === '/' ||
    pathname.startsWith('/nuestros-productores') ||
    ['/carrito', '/checkout'].includes(pathname) ||
    /^\/productos(?:\/[^/]+){0,2}$/.test(pathname);

  return (
    <footer className="site-footer">
      <div>
        <h3>Contacto</h3>
        <p>contacto@buenorigen.cl</p>
        <p>+56 9 1234 5678</p>
        <div className="footer-socials" aria-label="Redes sociales">
          <img
            src={
              home
                ? '/img/home-figma/footer-facebook.svg'
                : '/img/figma/footer-imgIconixtoSolidFacebook.svg'
            }
            alt="Facebook"
          />
          <img
            src={
              home
                ? '/img/home-figma/footer-x.svg'
                : '/img/figma/footer-imgIconixtoLinearX.svg'
            }
            alt="X"
          />
          <img
            src={
              home
                ? '/img/home-figma/footer-instagram.svg'
                : '/img/figma/footer-imgIconixtoSolidInstagram.svg'
            }
            alt="Instagram"
          />
          <img
            src={
              home
                ? '/img/home-figma/footer-tiktok.svg'
                : '/img/figma/footer-imgIconixtoSolidTiktok.svg'
            }
            alt="Tiktok"
          />
        </div>
      </div>
      <div>
        <h3>Navegación</h3>
        <ul>
          <li>
            <Link to="/">Inicio</Link>
          </li>
          <li>
            <Link to="/#categorias">Categorías</Link>
          </li>
          <li>
            <Link to="/nuestros-productores">Nuestros Productores</Link>
          </li>
          <li>
            <Link to="/#huella-verde">¿Qué es tu Huella Verde?</Link>
          </li>
          <li>
            <Link to="/#blog">Blog</Link>
          </li>
        </ul>
      </div>
      <div>
        <h3>Ayuda</h3>
        <ul>
          <li>
            <Link to="/mi-cuenta">Mi cuenta</Link>
          </li>
          <li>
            <Link to="/mi-cuenta/compras">Soporte</Link>
          </li>
          <li>
            <Link to="/mi-cuenta/compras">Servicio al cliente</Link>
          </li>
          <li>Políticas de privacidad</li>
          <li>Términos y condiciones</li>
        </ul>
      </div>
      <div className="footer-download">
        <h3>Consigue la app</h3>
        <img
          src="/img/home-figma/store-google.png"
          width="120"
          height="40"
          alt="Google Play"
        />
        <img
          src="/img/home-figma/store-apple.png"
          width="120"
          height="40"
          alt="App Store"
        />
      </div>
      <div className="copyright">
        © 2026 Buen Origen · Todos los derechos reservados
      </div>
    </footer>
  );
}
