import { useState } from 'react';
import { Modal } from './Modal';

const articles = [
  {
    title: '¿Cómo reconocer un producto verdaderamente sustentable?',
    description: 'Las preguntas que deberías hacerte antes de comprar.',
    date: '12 Noviembre 2026',
    tags: ['Educación', 'Confianza'],
    image: '/img/home-figma/blog-1.png',
    alt: 'Persona leyendo rodeada de plantas',
    text: 'Revisa la composición, las instrucciones de cuidado y la información de origen de cada producto. Prefiere piezas duraderas que puedas usar muchas veces. Preguntar cómo y dónde se fabrica te permite tomar decisiones mejor informadas y valorar el trabajo que hay detrás de cada compra.',
  },
  {
    title: 'Vivir de manera más sustentable no significa cambiarlo todo:',
    description: '8 hábitos cotidianos para comenzar hoy tu vida sustentable.',
    date: '25 de Octubre',
    tags: ['Consejos prácticos', 'Descubrimiento'],
    image: '/img/home-figma/blog-2.png',
    alt: 'Personas trabajando en un huerto',
    text: 'Comienza por llevar una bolsa reutilizable, aprovechar tus envases y elegir recargas. Antes de comprar, considera reparar, reutilizar o compartir. Separa los residuos limpios y secos, y guarda los restos orgánicos para compostar cuando puedas.',
  },
  {
    title:
      'Estamos mejorando nuestros envases por opciones más sustentables y eficientes…',
    description:
      'Descubre nuestras nuevas medidas, materiales, políticas y más aquí.',
    date: '03 de Diciembre',
    tags: ['Sustentabilidad', 'Transparencia'],
    image: '/img/home-figma/blog-3.png',
    alt: 'Materiales naturales y reutilizables sobre una mesa',
    text: 'Buscamos reducir el embalaje y elegir materiales que puedas reutilizar o separar para reciclar. La información de cada producto te ayudará a conocer su composición y a darle el cuidado adecuado a su envase.',
  },
];

export function BlogSection() {

  const [selected, setSelected] = useState<(typeof articles)[number] | null>(
    null,
  );

  return (
    <section id="blog" className="home-blog">
      <h2>Artículos de nuestro Blog</h2>
      <div className="home-blog-grid">
        {articles.map((article) => (
          <article key={article.title}>
            <img
              className="home-blog-photo"
              src={article.image}
              alt={article.alt}
              loading="lazy"
            />
            <p className="home-blog-date">{article.date}</p>
            <div className="home-blog-heading">
              <h3>{article.title}</h3>
              <button
                className="home-button home-button-secondary"
                type="button"
                aria-label={'Leer ' + article.title}
                onClick={() => setSelected(article)}
              >
                <img src="/img/home-figma/blog-arrow.svg" alt="" />
              </button>
            </div>
            <p>{article.description}</p>
            <ul aria-label="Temas">
              {article.tags.map((tag) => (
                <li key={tag}>#{tag}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)}>
          <p>{selected.text}</p>
        </Modal>
      )}
    </section>
  );
}
