import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllProducts } from '../api/client';
import type { ApiProduct } from '../api/client';
import { BlogSection } from '../components/BlogSection';
import { CatalogProductCard } from '../components/CatalogProductCard';
import { Categories } from '../components/Categories';
import { Entrepreneurs } from '../components/Entrepreneurs';
import { Modal } from '../components/Modal';

const artwork = '/img/home-figma/';

const commitments = [
  [
    'recycle',
    'Cero Residuos',
    'Usamos ingredientes y materiales sustentables para crear productos que cuidan nuestro entorno y reducen los residuos.',
  ],
  [
    'bunny',
    'Cruelty Free',
    'Productos respetuosos con los animales, elaborados sin ingredientes de origen animal y con alternativas conscientes.',
  ],
  [
    'leaf',
    'Libre de tóxicos',
    'Priorizamos ingredientes de origen natural, evitando componentes que puedan ser perjudiciales para las personas y el medio ambiente.',
  ],
  [
    'local',
    'Productos locales',
    'Conectamos a productores de Santiago con personas que buscan consumir local, apoyando el trabajo y las historias detrás de cada producto.',
  ],
];

function HomeShelf({ title, products, to, status, }: { title: string; products: ApiProduct[]; to: string; status: 'loading' | 'error' | 'ready'; }) {

  return (
    <section className="home-shelf">
      <header>
        <h2>{title}</h2>
        <Link className="home-link" to={to}>
          Ver más <img src={artwork + 'arrow-green.svg'} alt="" />
        </Link>
      </header>
      {status === 'loading' && <p role="status">Cargando productos…</p>}
      {status === 'error' && (
        <p role="status">El catálogo no está disponible por el momento.</p>
      )}
      {status === 'ready' && products.length === 0 && (
        <p>No hay productos en esta selección por el momento.</p>
      )}
      <div className="home-shelf-grid">
        {products.map((product) => (
          <CatalogProductCard
            key={product.id}
            product={product}
            presentation="home"
          />
        ))}
      </div>
    </section>
  );
}

export function Home() {

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>(
    'loading',
  );
  const [showProducers, setShowProducers] = useState(false);
  const [showPoints, setShowPoints] = useState(false);

  useEffect(() => {

    const controller = new AbortController();

    getAllProducts({ sortBy: 'id', sortDirection: 'ASC' }, controller.signal)
      .then((data) => {

        if (!controller.signal.aborted) {
          setProducts(data);

          setStatus('ready');
        }
      })
      .catch(() => {

        if (!controller.signal.aborted) {
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, []);

  const popular = [...products]
    .sort(
      (a, b) => b.reviewCount - a.reviewCount || (b.rating ?? 0) - (a.rating ?? 0),
    )
    .slice(0, 8);
  const offers = products
    .filter(
      (product) => product.available && product.finalPrice < product.price,
    )
    .slice(0, 8);
  const gifts = products.filter(
    (product) => product.available && [2, 5, 8].includes(product.categoryId),
  );
  const giftSelection = [2, 5, 8].flatMap((categoryId) => gifts
      .filter((product) => product.categoryId === categoryId)
      .slice(0, categoryId === 8 ? 2 : 3),
  );

  return (
    <main className="home-view redesigned-home">
      <section className="home-hero">
        <div className="home-hero-art" aria-hidden="true">
          <div className="home-hero-scene">
            <img
              className="home-hero-olive"
              src={artwork + 'hero-olive.svg'}
              alt=""
            />
            <img
              className="home-hero-orange"
              src={artwork + 'hero-orange.svg'}
              alt=""
            />
            <img
              className="home-hero-people"
              src={artwork + 'hero-producers.png'}
              alt=""
              fetchPriority="high"
            />
          </div>
          <img
            className="home-hero-left"
            src={artwork + 'hero-left.png'}
            alt=""
          />
          <img
            className="home-hero-top"
            src={artwork + 'hero-top.png'}
            alt=""
          />
          <img
            className="home-hero-right"
            src={artwork + 'hero-right.png'}
            alt=""
          />
          <img
            className="home-hero-wave"
            src={artwork + 'hero-wave.svg'}
            alt=""
          />
        </div>
        <div className="home-width home-hero-content">
          <h1>Cuidemos el planeta una compra a la vez</h1>
          <p>
            Productos naturales, hechos con dedicación por una cooperativa de 8
            productores locales.
          </p>
          <div className="home-hero-actions">
            <Link className="home-button" to="/#huella-verde">
              Conocer más <img src={artwork + 'button-leaf.svg'} alt="" />
            </Link>
            <Link className="home-button home-button-secondary" to="/productos">
              Ver productos
            </Link>
          </div>
        </div>
      </section>

      <Categories />

      <div className="home-width home-sections">
        <section className="home-feature">
          <img src={artwork + 'recycled.png'} alt="" loading="lazy" />
          <div>
            <h2>Conoce nuestra colección reciclada</h2>
            <p>Productos sustentables para un hogar más consciente.</p>
            <Link className="home-button" to="/productos?atributo=Reciclado">
              Ir ahora <img src={artwork + 'arrow-white.svg'} alt="" />
            </Link>
          </div>
        </section>

        <HomeShelf
          title="Más populares en Buen Origen"
          products={popular}
          to="/productos"
          status={status}
        />

        <section
          className="home-feature home-feature-reverse"
          id="emprendedores"
        >
          <img src={artwork + 'producers.png'} alt="" loading="lazy" />
          <div>
            <h2>Detrás de cada producto, una historia.</h2>
            <p>
              Conoce los emprendimientos locales que dan vida a Buen Origen.
            </p>
            <button
              className="home-button"
              type="button"
              aria-expanded={showProducers}
              onClick={() => setShowProducers(!showProducers)}
            >
              Conoce a nuestros productores{' '}
              <img src={artwork + 'arrow-white.svg'} alt="" />
            </button>
          </div>
        </section>

        {showProducers && <Entrepreneurs embedded />}

        <HomeShelf
          title="Todas las ofertas de Buen Origen en un solo lugar"
          products={offers}
          to="/productos?ofertas=1"
          status={status}
        />

        <section className="home-feature">
          <img src={artwork + 'shipping.png'} alt="" loading="lazy" />
          <div>
            <h2>¡Múltiples productos, un solo envío!</h2>
            <p>
              Recibe tus productos favoritos en la puerta de tu casa, estés
              donde estés en Chile.
            </p>
            <Link className="home-button" to="/productos">
              Ir ahora <img src={artwork + 'arrow-white.svg'} alt="" />
            </Link>
          </div>
        </section>

        <HomeShelf
          title="¡Regalos perfectos para esa persona especial!"
          products={giftSelection}
          to="/productos/decoracion-y-artesania"
          status={status}
        />
      </div>

      <div className="home-impact">
        <div className="home-width">
          <section className="home-footprint" id="huella-verde">
            <h2>¿Qué es tu Huella Verde?</h2>
            <p>
              Cada producto tiene un impacto, desde su producción, hasta su
              elaboración y transporte. Buen Origen convierte tus elecciones
              conscientes en un impacto positivo.
            </p>
            <div className="home-footprint-process">
              <figure>
                <img src={artwork + 'production.png'} alt="" loading="lazy" />
                <figcaption>Producción</figcaption>
              </figure>
              <img
                className="home-footprint-path"
                src={artwork + 'footprint-path-1.svg'}
                alt=""
              />
              <figure>
                <img src={artwork + 'making.png'} alt="" loading="lazy" />
                <figcaption>Elaboración</figcaption>
              </figure>
              <img
                className="home-footprint-path"
                src={artwork + 'footprint-path-2.svg'}
                alt=""
              />
              <figure>
                <img src={artwork + 'transport.png'} alt="" loading="lazy" />
                <figcaption>Transporte</figcaption>
              </figure>
            </div>
            <div className="home-points">
              <img
                className="home-points-logo"
                src={artwork + 'points.png'}
                alt=""
                loading="lazy"
              />
              <span className="home-points-line" aria-hidden="true">
                <img src={artwork + 'points-line.svg'} alt="" />
              </span>
              <div>
                <h3>Puntos Verdes</h3>
                <p>¡Acumula con cada compra y canjéalos en nuevos productos!</p>
              </div>
              <button
                className="home-button"
                type="button"
                onClick={() => setShowPoints(true)}
              >
                Conocer cómo funciona{' '}
                <img src={artwork + 'points-arrow.svg'} alt="" />
              </button>
            </div>
          </section>

          <section className="home-commitments" id="compromiso">
            <h2>Nuestro compromiso en Buen Origen</h2>
            <div className="home-commitment-grid">
              {commitments.map(([icon, title, description]) => (
                <article key={icon}>
                  <div>
                    <img src={artwork + 'commit-' + icon + '.svg'} alt="" />
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </section>

          <BlogSection />
        </div>
      </div>
      {showPoints && (
        <Modal
          title="Cómo funcionan los Puntos Verdes"
          onClose={() => setShowPoints(false)}
        >
          <p>
            Acumulas Puntos Verdes al comprar. Consulta tu saldo y los
            movimientos de tu cuenta en la sección Puntos Verdes. Si tienes
            saldo suficiente, puedes usarlo como método de pago durante la
            compra.
          </p>
        </Modal>
      )}
    </main>
  );
}
