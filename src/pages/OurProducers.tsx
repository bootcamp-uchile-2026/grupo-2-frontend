import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getProductImageUrl } from '../api/client';
import { loadProducers } from '../api/publicProducers';
import type { ProducerProfile } from '../api/publicProducers';
import { CatalogProductCard } from '../components/CatalogProductCard';
import { editorialFor } from '../data/producerEditorialMock';

const path = '/nuestros-productores';
const art = '/img/our-producers/';
const labels = [
  'Todos',
  'Alimentos',
  'Cuidado Personal',
  'Huerto y Jardinería',
  'Limpieza del Hogar',
  'Aromas y Bienestar',
  'Ropa y Accesorios',
  'Mascotas',
  'Decoración y Artesanías',
];
const options = [0, 1, 6, 3, 5, 8, 7, 4, 2];

function ProducerImage({ producer }: { producer: ProducerProfile }) {

  const [url, setUrl] = useState('');
  const file = producer.bannerFileId;

  useEffect(() => {

    let active = true;

    if (file) {
      getProductImageUrl(file)
        .then((src) => {

          if (active) {
            setUrl(src);
          }
        })
        .catch(() => {});
    }

    return () => {

      active = false;
    };
  }, [file]);

  const fallback =
    labels[producer.category] && producer.category
      ? art + 'banner-' + producer.category + '.png'
      : '/img/home-figma/producers.png';

  return (
    <img
      className="maker-photo"
      src={url || fallback}
      onError={() => setUrl('')}
      loading="lazy"
      alt=""
    />
  );
}

function CategoryPicker({ value, change, }: { value: number; change: (id: number) => void; }) {

  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {

    function close(event: Event) {

      if (ref.current && !ref.current.contains(event.target as Node)) {
        ref.current.open = false;
      }
    }

    document.addEventListener('pointerdown', close);

    document.addEventListener('focusin', close);

    return () => {

      document.removeEventListener('pointerdown', close);

      document.removeEventListener('focusin', close);
    };
  }, []);

  function dismiss() {

    if (ref.current) {
      ref.current.open = false;

      ref.current.querySelector('summary')?.focus();
    }
  }

  return (
    <div className="maker-filter">
      Categoría
      <details
        ref={ref}
        onKeyDown={(event) => {

          if (event.key === 'Escape') {
            dismiss();
          }
        }}
      >
        <summary aria-label={'Categoría: ' + labels[value]}>
          {labels[value]}
          <img src={art + 'down.svg'} alt="" />
        </summary>
        <div>
          {options.map((id) => (
            <button
              key={id}
              aria-pressed={value === id}
              onClick={() => {

                change(id);

                dismiss();
              }}
            >
              {labels[id]}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}

export function ProducerDirectory({ profiles, }: { profiles: ProducerProfile[]; }) {

  const [params, setParams] = useSearchParams();
  const selected = Number(params.get('categoria'));
  const category = options.includes(selected) ? selected : 0;
  const visible = profiles.filter(
    (p) => !category || p.categories.includes(category),
  );

  return (
    <>
      <p>Conoce a las personas detras de estos Productos</p>
      <CategoryPicker
        value={category}
        change={(id) => setParams(id ? { categoria: String(id) } : {})}
      />
      <div className="maker-grid">
        {visible.map((p) => (
          <article key={p.id} data-category={p.category}>
            <div className="maker-cover">
              <ProducerImage producer={p} />
              {p.category > 0 && labels[p.category] && (
                <span>
                  <img src={art + 'badge-' + p.category + '.svg'} alt="" />
                </span>
              )}
            </div>
            <h2>{editorialFor(p.businessName)?.business ?? p.businessName}</h2>
            <small>{p.category ? labels[p.category] : p.location}</small>
            <p>{p.description}</p>
            <Link
              className="maker-action"
              to={
                path + '/' + p.id + (category ? '?categoria=' + category : '')
              }
            >
              Ver Perfil
              <img src={art + 'user.svg'} alt="" />
            </Link>
          </article>
        ))}
        {!visible.length && (
          <p role="status">No hay productores en esta selección.</p>
        )}
      </div>
    </>
  );
}

function Featured({ producer }: { producer: ProducerProfile }) {

  const products = [...producer.products].sort(
    (a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured) ||
      (a.isFeatured ? b.id - a.id : 0),
  );
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {

    const el = rail.current!;

    function update() {

      setEdges({
        start: el.scrollLeft < 1,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
      });
    }

    const observer = new ResizeObserver(update);

    observer.observe(el);

    el.addEventListener('scroll', update);

    return () => {

      observer.disconnect();

      el.removeEventListener('scroll', update);
    };
  }, []);

  function move(direction: number) {

    const el = rail.current;

    if (el?.firstElementChild) {
      el.scrollBy({
        left:
          direction *
          (el.firstElementChild.clientWidth +
            parseFloat(getComputedStyle(el).columnGap)),
      });
    }
  }

  return (
    <section className="maker-featured home-shelf">
      <div className="maker-heading">
        <h2>Productos Destacados</h2>
        <Link to={'/productos?productor=' + producer.id}>
          Ver Catalogo
          <img src={art + 'book.svg'} alt="" />
        </Link>
      </div>
      <div className="maker-carousel">
        {!edges.start && (
          <button aria-label="Producto anterior" onClick={() => move(-1)}>
            <img src={art + 'next.svg'} alt="" />
          </button>
        )}
        <div className="maker-rail" ref={rail}>
          {products.map((product) => (
            <CatalogProductCard
              key={product.id}
              product={product}
              presentation="home"
            />
          ))}
          {!producer.products.length && (
            <p>Aún no hay productos disponibles.</p>
          )}
        </div>
        {!edges.end && (
          <button aria-label="Producto siguiente" onClick={() => move(1)}>
            <img src={art + 'next.svg'} alt="" />
          </button>
        )}
      </div>
    </section>
  );
}

function socialUrl(value?: string | null) {

  if (value && URL.canParse(value) && new URL(value).protocol === 'https:') {
    return value;
  }

  return undefined;
}

export function ProducerDetail({ producer }: { producer: ProducerProfile }) {

  const story = editorialFor(producer.businessName);
  const name =
    [producer.firstName, producer.lastName].filter(Boolean).join(' ') ||
    story?.name ||
    producer.businessName;
  const badges =
    story?.badges ??
    producer.sustainabilityAttributes?.map(({ name }, index) => [
      ['leaf', 'tree', 'heart'][index % 3],
      name,
    ]) ??
    [];
  const networks = [
    { name: 'Instagram', url: socialUrl(producer.instagramUrl) },
    { name: 'Facebook', url: socialUrl(producer.facebookUrl) },
  ];

  return (
    <>
      <section className="maker-intro">
        {/* Retrato temporal compartido hasta disponer de las fotos individuales. */}
        <img
          className="maker-photo"
          src={art + 'portrait.png'}
          alt=""
          width="368"
          height="368"
        />
        <div>
          <h2>{name}</h2>
          {name !== producer.businessName && (
            <strong>{story?.business ?? producer.businessName}</strong>
          )}
          <span>
            {producer.categoryName ??
              (producer.category ? labels[producer.category] : '')}
          </span>
          <p>{story?.description ?? producer.description}</p>
        </div>
      </section>
      {badges.length > 0 && (
        <div className="maker-stamps">
          {badges.map(([icon, text]) => (
            <div key={text}>
              <img src={art + icon + '.svg'} alt="" />
              {text}
            </div>
          ))}
        </div>
      )}
      <Featured producer={producer} />
      <section className="maker-story">
        <div
          className="maker-video"
          role="img"
          aria-label={'Vista previa del video de ' + producer.businessName}
        >
          <img src={art + 'play.svg'} alt="" />
        </div>
        <blockquote>
          {producer.videoDescription ||
            story?.quote ||
            producer.shortDescription ||
            producer.description}
          <cite>{name}</cite>
        </blockquote>
        <div className="maker-social">
          Redes Sociales
          {networks.map(({ name: network, url }) => {

            const content = (
              <>
                {network}
                <img src={art + network.toLowerCase() + '.svg'} alt="" />
              </>
            );

            return url ? (
              <a
                key={network}
                className="maker-action"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {content}
              </a>
            ) : (
              <button
                disabled
                title="Enlace pendiente"
                className="maker-action"
                key={network}
              >
                {content}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function OurProducers() {

  const { producerId } = useParams();

  return (
    <ProducerPage
      key={producerId}
      id={producerId === undefined ? undefined : Number(producerId)}
    />
  );
}

function ProducerPage({ id }: { id?: number }) {

  const [profiles, setProfiles] = useState<ProducerProfile[]>();
  const [error, setError] = useState(
    id !== undefined && (!Number.isSafeInteger(id) || id <= 0),
  );
  const [params] = useSearchParams();

  useEffect(() => {

    if (id !== undefined && (!Number.isSafeInteger(id) || id <= 0)) {
      return;
    }

    const controller = new AbortController();

    loadProducers(id, controller.signal)
      .then((data) => {

        if (!controller.signal.aborted) {
          setProfiles(data);
        }
      })
      .catch(() => {

        if (!controller.signal.aborted) {
          setError(true);
        }
      });

    return () => controller.abort();
  }, [id]);

  const current = id !== undefined ? profiles?.[0] : undefined;

  return (
    <main
      className="our-producers redesigned-home"
      data-detail={id !== undefined}
    >
      <nav aria-label="Ruta de navegación">
        <Link to="/">Home</Link>
        <img src={art + 'right.svg'} alt="" />
        <Link to={{ pathname: path, search: params.toString() }}>
          Nuestros Productores
        </Link>
        {current && (
          <>
            <img src={art + 'right.svg'} alt="" />
            <span>
              {editorialFor(current.businessName)?.business ??
                current.businessName}
            </span>
          </>
        )}
      </nav>
      <h1>Nuestros Productores</h1>
      {error ? (
        <p role="alert">No se pudo cargar la información de productores.</p>
      ) : !profiles ? (
        <p role="status">Cargando productores…</p>
      ) : current ? (
        <ProducerDetail producer={current} />
      ) : (
        <ProducerDirectory profiles={profiles} />
      )}
    </main>
  );
}
