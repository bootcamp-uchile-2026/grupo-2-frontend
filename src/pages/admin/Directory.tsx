import { code, date, money } from './format';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { catalog, producers, orders, stages, isReady } from '../../api/admin';
import type { Producer, Purchase } from '../../api/admin';
import { Glyph, Heading, Remote, Table } from './shared';

type Section = 'productores' | 'pedidos' | 'productos';

const copy = {
  productores: [
    'Productores',
    'Administra los perfiles de quienes elaboran los productos sustentables.',
    'Nombre productor',
    'Nombre, tienda o correo',
  ],
  pedidos: [
    'Pedidos',
    'Consulta las compras del ecommerce y gestiona su preparación y despacho.',
    'Nombre del pedido',
    'Número, cliente o productor',
  ],
  productos: [
    'Productos',
    'Consulta los productos del catálogo y sus existencias.',
    'Producto',
    'Nombre o tienda',
  ],
};
const headers = {
  productores: ['Productor', 'Tienda', 'Estado', 'Acciones'],
  pedidos: ['Pedido', 'Cliente / Productor', 'Total', 'Estado', 'Acciones'],
  productos: ['Producto', 'Tienda', 'Precio', 'Stock'],
};

async function loadPeople(signal: AbortSignal) {

  const [people, info] = await Promise.all([
    producers(signal),
    catalog(signal).catch(() => null),
  ]);

  return { people, info };
}

async function loadOrders(signal: AbortSignal) {

  const [sales, info] = await Promise.all([
    orders(signal),
    catalog(signal).catch(() => null),
  ]);

  return { sales, info };
}

const orderDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function Directory({ section }: { section: Section }) {

  const [title, subtitle] = copy[section];

  return (
    <>
      <Heading title={title} subtitle={subtitle} />
      {section === 'productores' ? (
        <Remote load={loadPeople}>
          {({ people, info }) => (
            <Rows section={section} people={people} info={info} />
          )}
        </Remote>
      ) : section === 'pedidos' ? (
        <Remote load={loadOrders}>
          {({ sales, info }) => (
            <Rows section={section} sales={sales} info={info} />
          )}
        </Remote>
      ) : (
        <Remote load={catalog}>
          {(info) => <Rows section={section} info={info} />}
        </Remote>
      )}
    </>
  );
}

export function Avatar({ person }: { person: Producer }) {

  return (
    <span className="adm-avatar" aria-hidden="true">
      {person.firstName?.[0]}
      {person.lastName?.[0]}
    </span>
  );
}

function Rows({ section, people = [], sales = [], info, }: { section: Section; people?: Producer[]; sales?: Purchase[]; info?: Awaited<ReturnType<typeof catalog>> | null; }) {

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [filter, setFilter] = useState('');
  const [, , label, hint] = copy[section];
  const stores = new Map(
    info?.items.map((product) => [product.id, product.producerName]),
  );

  const sellers = (order: Purchase) => [
      ...new Set(
        order.items?.map((item) => stores.get(item.productId)).filter(Boolean),
      ),
    ].join(', ');

  const options =
    section === 'pedidos'
      ? { ...stages, READY: 'Listo para despacho' }
      : section === 'productores'
        ? { yes: 'Activa', no: 'Deshabilitada' }
        : { yes: 'Disponible', no: 'Sin disponibilidad' };

  const matches = (...parts: unknown[]) => parts.join(' ').toLowerCase().includes(search.trim().toLowerCase());

  const enabled = (value: boolean) => !status || status === (value ? 'yes' : 'no');

  const byCategory = (id: number) => !filter || String(id) === filter;

  const details = (id: number) => (
    <Link className="adm-secondary" to={'/admin/' + section + '/' + id}>
      Ver detalle <Glyph name="Eye" />
    </Link>
  );

  const rows =
    section === 'productores'
      ? people
          .filter(
            (p) => matches(
                p.firstName,
                p.lastName,
                p.businessName,
                p.email,
                code(p.id),
              ) &&
              enabled(p.isActive) &&
              (!filter ||
                info?.items.some(
                  (i) => i.producerId === p.id && byCategory(i.categoryId),
                )),
          )
          .map((p) => {

            const categories = info?.categories.filter((c) => info.items.some(
                (i) => i.producerId === p.id && i.categoryId === c.id,
              ),
            );

            return (
              <tr key={p.id}>
                <td>
                  <Avatar person={p} />
                  {p.firstName} {p.lastName}
                  <small>{code(p.id)}</small>
                </td>
                <td>
                  {p.businessName}
                  <small>{categories?.map((c) => c.name).join(', ')}</small>
                </td>
                <td>
                  <span className={p.isActive ? 'badge' : 'badge pending'}>
                    {p.isActive ? 'Activa' : 'Deshabilitada'}
                  </span>
                </td>
                <td>{details(p.id)}</td>
              </tr>
            );
          })
      : section === 'pedidos'
        ? sales
            .filter(
              (o) => matches(
                  '#BO-' + o.id,
                  o.shippingAddress?.recipientName,
                  sellers(o),
                  o.items?.map((i) => i.productName),
                ) &&
                (!status || status === (isReady(o) ? 'READY' : o.status)) &&
                (!filter || orderDay.format(new Date(o.createdAt)) === filter),
            )
            .map((o) => (
              <tr key={o.id}>
                <td>
                  #BO-{o.id}
                  <small>{date(o.createdAt)}</small>
                </td>
                <td>
                  {o.shippingAddress?.recipientName ||
                    'Cliente ' + o.customerId}
                  <small>{sellers(o)}</small>
                </td>
                <td>{money(o.total)}</td>
                <td>
                  <span
                    className={
                      ['PENDING', 'PREPARING', 'CONFIRMED'].includes(o.status)
                        ? 'badge pending'
                        : 'badge'
                    }
                  >
                    {isReady(o) ? 'Listo para despacho' : stages[o.status]}
                  </span>
                </td>
                <td>{details(o.id)}</td>
              </tr>
            ))
        : info?.items
            .filter(
              (i) => matches(i.name, i.producerName) &&
                enabled(i.available) &&
                byCategory(i.categoryId),
            )
            .map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td>{i.producerName}</td>
                <td>{money(i.finalPrice)}</td>
                <td>{i.stock}</td>
              </tr>
            ));

  return (
    <>
      <div className="adm-filters">
        <label>
          {label}
          <input
            type="search"
            placeholder={hint}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Estado
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(options).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {section === 'pedidos' ? (
          <label>
            Fecha de compra
            <span className="adm-date">
              {!filter && <span>Seleccionar fechas</span>}
              <input
                type="date"
                aria-label="Fecha de compra"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                onClick={(event) => event.currentTarget.showPicker?.()}
              />
              {filter && (
                <button
                  type="button"
                  aria-label="Limpiar fecha"
                  onClick={() => setFilter('')}
                >
                  ×
                </button>
              )}
            </span>
          </label>
        ) : (
          <label>
            Categoría
            <select
              value={filter}
              disabled={info === null}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">
                {info === null ? 'No disponible' : 'Todas'}
              </option>
              {info?.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <Table headers={headers[section]}>
        {rows?.length ? (
          rows
        ) : (
          <tr>
            <td colSpan={headers[section].length}>Sin resultados</td>
          </tr>
        )}
      </Table>
    </>
  );
}
