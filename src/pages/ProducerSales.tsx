export function ProducerSales() {

  return (
    <section className="producer-sales">
      <header className="producer-sales-heading">
        <p className="producer-eyebrow">MI TIENDA</p>
        <h1>Ventas</h1>
        <p>Revisa y administra los pedidos de tus productos.</p>
      </header>

      <section className="producer-sales-summary">
        <article className="producer-sales-card">
          <span>Ventas totales</span>
          <strong>—</strong>
          <small>Información pendiente de conexión</small>
        </article>

        <article className="producer-sales-card">
          <span>Pedidos recibidos</span>
          <strong>—</strong>
          <small>Información pendiente de conexión</small>
        </article>

        <article className="producer-sales-card">
          <span>Pedidos pendientes</span>
          <strong>—</strong>
          <small>Información pendiente de conexión</small>
        </article>
      </section>

      <section className="producer-sales-list">
        <div className="producer-sales-list-heading">
          <div>
            <h2>Mis pedidos</h2>
            <p>Consulta aquí las compras realizadas en tu tienda.</p>
          </div>
        </div>

        <div className="producer-sales-empty">
          <h3>Aún no hay pedidos para mostrar</h3>
          <p>
            Cuando recibas pedidos, podrás revisarlos y gestionar su estado
            desde esta sección.
          </p>
        </div>
      </section>
    </section>
  );
}
