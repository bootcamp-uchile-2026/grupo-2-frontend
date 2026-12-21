import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'vite';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};

// API simulada (server/index.mjs) en un puerto propio para las pruebas de fetch.
const apiPort = String(3900 + Math.floor(Math.random() * 90));
const api = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, API_PORT: apiPort },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await once(api.stdout, 'data');
process.env.VITE_API_URL = `http://localhost:${apiPort}`;

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
});
const {
  cartStore,
  readItems,
  selectCartCount,
  selectCartSubtotal,
  selectCartTotal,
} = await server.ssrLoadModule('/src/store/cart.ts');
const { AccountContext, passwordHash, passwordValid } =
  await server.ssrLoadModule('/src/store/account.ts');
const { Product } = await server.ssrLoadModule('/src/pages/Product.tsx');
const { Cart } = await server.ssrLoadModule('/src/pages/Cart.tsx');
const { Checkout } = await server.ssrLoadModule('/src/pages/Checkout.tsx');
const { OrderConfirmation } = await server.ssrLoadModule(
  '/src/components/OrderConfirmation.tsx',
);
const { Account } = await server.ssrLoadModule('/src/pages/Account.tsx');
const { Recovery } = await server.ssrLoadModule('/src/pages/Access.tsx');
const { ShippingForm } = await server.ssrLoadModule(
  '/src/pages/ShippingForm.tsx',
);
const noop = () => {};
test('La confirmación presenta método, dirección y entrega del pedido sin inventar datos de tarjeta', () => {
  const order = {
    id: 'pedido-demo-123',
    contact: { email: 'persona@example.com' },
    payment: 'Tarjeta de débito',
    address: 'Los Aromos 120, Ñuñoa',
    delivery: '21 de octubre de 2026',
    points: 179,
  };
  const html = renderToString(
    createElement(
      MemoryRouter,
      null,
      createElement(OrderConfirmation, {
        order,
        registered: true,
        notify: noop,
      }),
    ),
  );
  for (const value of [
    order.contact.email,
    order.payment,
    order.address,
    order.delivery,
    order.id,
    '179 Puntos Verdes',
    'Método de Pago',
    'Dirección',
    'Fecha de entrega',
  ]) {
    assert.ok(html.replace(/<!--.*?-->/g, '').includes(value), value);
  }
  assert.ok(html.includes(`/mi-cuenta/compras/${order.id}`));
  assert.ok(!html.includes('4321'));
  assert.ok(html.includes('no se realizan cobros ni se envían correos'));
});
const account = {
  user: null,
  orders: [],
  login: noop,
  register: noop,
  socialLogin: noop,
  logout: noop,
  updateProfile: noop,
  changePassword: noop,
  recover: noop,
  placeOrder: noop,
};

function render( Component, route, routePattern = '*', props = {}, accountValue = account, ) {
  return renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: [route] },
      createElement(
        AccountContext.Provider,
        { value: accountValue },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: routePattern,
            element: createElement(Component, props),
          }),
        ),
      ),
    ),
  ).replace(/<!--[^]*?-->/g, '');
}

after(async () => {
  api.kill();
  await server.close();
});

test('Un producto desconocido muestra error y no permite comprarlo', () => {
  const html = render(
    Product,
    '/productos/ropa-y-accesorios/producto?name=NoExiste',
  );
  assert.match(html, /Producto no encontrado/);
  assert.doesNotMatch(html, /Agregar a carrito/);
});

test('Carrito y checkout vacíos ofrecen volver al catálogo', () => {
  for (const Component of [Cart, Checkout]) {
    const html = render(Component, '/checkout', '*', { openAuth: noop });
    assert.match(html, /Tu carrito está vacío/);
    assert.match(html, /Explorar productos|Seguir comprando/);
    assert.doesNotMatch(html, /Confirmar y pagar/);
  }
});

test('Calle sin número desactiva el campo obligatorio del número', () => {
  const html = render(ShippingForm, '/checkout', '*', {
    confirm: noop,
    noNumber: true,
    setNoNumber: noop,
    contact: { name: '', lastName: '', email: '', phone: '', rut: '' },
  });
  const numberInput = html.match(/<input[^>]*id="street-number"[^>]*>/)?.[0];
  assert.ok(numberInput);
  assert.match(numberInput, /disabled/);
  assert.doesNotMatch(numberInput, /required/);
  assert.match(html, /name="firstName"/);
  const emailInput = html.match(/<input[^>]*name="email"[^>]*>/)?.[0];
  assert.ok(emailInput);
  assert.match(emailInput, /type="email"/);
  assert.match(emailInput, /required/);
});

test('Mis compras no muestra pedidos de otra cuenta', () => {
  const orders = [
    {
      id: 'own',
      owner: 'samanta',
      date: '2026-10-14T12:00:00Z',
      items: [{ name: 'Producto propio' }],
      status: 'Pedido recibido',
      total: 13990,
    },
    {
      id: 'foreign',
      owner: 'otra-cuenta',
      date: '2026-10-14T12:00:00Z',
      items: [{ name: 'Producto privado ajeno' }],
      status: 'Pedido recibido',
      total: 13990,
    },
  ];
  const html = render(
    Account,
    '/mi-cuenta/compras',
    '/mi-cuenta/:section',
    {},
    { ...account, user: { id: 'samanta', name: 'Samanta' }, orders },
  );
  assert.match(html, /Producto propio/);
  assert.doesNotMatch(html, /Producto privado ajeno|foreign/);
});

test('Recuperación ofrece un formulario de correo y retorno al acceso', () => {
  const html = render(Recovery, '/recuperar-cuenta');
  assert.match(html, /Recupera tu contraseña/);
  assert.match(html, /Enviar enlace/);
  assert.match(html, /type="email" required/);
  assert.match(html, /Volver a iniciar sesión/);
});

test('Contraseñas débiles se rechazan y el hash usa una sal', async () => {
  assert.equal(passwordValid('abc'), false);
  assert.equal(passwordValid('abcdefgh'), false);
  assert.equal(passwordValid('12345678'), false);
  assert.equal(passwordValid('BuenOrigen2026'), true);
  const hash = await passwordHash('BuenOrigen2026', 'salt-one');
  assert.notEqual(hash, 'BuenOrigen2026');
  assert.equal(hash, await passwordHash('BuenOrigen2026', 'salt-one'));
  assert.notEqual(hash, await passwordHash('BuenOrigen2026', 'salt-two'));
});

test('Un carrito corrupto no impide abrir la aplicación', () => {
  storage.set('bad-cart', 'not-json');
  assert.deepEqual(readItems('bad-cart'), []);
  storage.set(
    'bad-cart',
    JSON.stringify([{ name: 'Producto', price: 100, qty: -1 }]),
  );
  assert.deepEqual(readItems('bad-cart'), []);
});

test('El store agrupa variantes, calcula totales y conserva el formato de eco-cart', () => {
  const { add, notify, setCart } = cartStore.getState();
  const item = {
    name: 'Polera Aurora',
    price: 13990,
    size: 's',
    color: 'negro',
  };

  try {
    add(item, 2);
    add(item);
    add({ ...item, size: 'm' });

    const expected = [
      { ...item, qty: 3 },
      { ...item, size: 'm', qty: 1 },
    ];
    const state = cartStore.getState();
    assert.deepEqual(state.cart, expected);
    assert.equal(selectCartCount(state), 4);
    assert.equal(selectCartTotal(state), 55960);
    assert.equal(state.message, 'Polera Aurora se agregó al carrito');
    assert.deepEqual(readItems('eco-cart'), expected);

    setCart((cart) => cart.slice(1));
    assert.deepEqual(readItems('eco-cart'), expected.slice(1));
    setCart([]);
    assert.deepEqual(readItems('eco-cart'), []);
  } finally {
    notify('');
    setCart([]);
  }
});

const { products, productUrl, quickSelection } = await server.ssrLoadModule(
  '/src/data/products.ts',
);
const { categories, categorySlug } = await server.ssrLoadModule(
  '/src/data/categories.ts',
);

const {
  getProducts,
  getProductImageUrl,
  getCategories,
  getCategory,
  login,
  createCustomer,
  ApiError,
} = await server.ssrLoadModule('/src/api/client.ts');
const { CatalogProductCard } = await server.ssrLoadModule(
  '/src/components/CatalogProductCard.tsx',
);

const { content: apiCategories } = await getCategories({ size: 100 });

test('Cada categoría del backend corresponde a una ruta y muestra solo sus productos', async () => {
  assert.deepEqual(
    apiCategories.map((category) => categorySlug(category.name)).sort(),
    categories.map((category) => category.id).sort(),
  );
  for (const category of apiCategories) {
    const slug = categorySlug(category.name);
    const own = products.filter((product) => product.department === slug);
    assert.ok(own.length >= 6, category.name);
    const result = await getProducts({ categoryId: category.id, size: 100 });
    assert.ok(
      result.content.every((product) => product.categoryId === category.id),
    );
    assert.deepEqual(
      result.content.map((product) => product.name).sort(),
      own.map((product) => product.name).sort(),
      category.name,
    );
  }
});

test('GET /products pagina desde 0 y ordena en el servidor', async () => {
  const clothing = apiCategories.find(
    (category) => categorySlug(category.name) === 'ropa-y-accesorios',
  );
  const first = await getProducts({ categoryId: clothing.id, size: 4 });
  assert.equal(first.page, 0);
  assert.equal(first.content.length, 4);
  assert.equal(first.totalPages, Math.ceil(first.totalElements / 4));
  const second = await getProducts({
    categoryId: clothing.id,
    page: 1,
    size: 4,
  });
  assert.equal(second.page, 1);
  assert.ok(
    second.content.every((p) => !first.content.some((q) => q.id === p.id)),
  );
  const sorted = await getProducts({
    categoryId: clothing.id,
    size: 100,
    sortBy: 'finalPrice',
    sortDirection: 'DESC',
  });
  assert.deepEqual(
    sorted.content.map((p) => p.finalPrice),
    sorted.content.map((p) => p.finalPrice).toSorted((a, b) => b - a),
  );
  const found = await getProducts({ search: 'POLERA' });
  assert.ok(found.totalElements > 0);
  assert.ok(found.content.every((p) => /polera/i.test(p.name)));
  await assert.rejects(
    getProducts({ sortBy: 'color' }),
    (error) => error instanceof ApiError && error.status === 400,
  );
});

test('GET /categories pagina desde 0 y GET /categories/:id responde 404 si no existe', async () => {
  const page = await getCategories({ page: 1, size: 3 });
  assert.equal(page.totalElements, categories.length);
  assert.equal(page.totalPages, Math.ceil(categories.length / 3));
  assert.deepEqual(
    page.content.map((c) => c.id),
    apiCategories.slice(3, 6).map((c) => c.id),
  );
  const first = await getCategory(apiCategories[0].id);
  assert.deepEqual(first, apiCategories[0]);
  await assert.rejects(
    getCategory(9999),
    (error) => error instanceof ApiError && error.status === 404,
  );
  await assert.rejects(
    getCategories({ size: 500 }),
    (error) => error instanceof ApiError && error.status === 400,
  );
});

test('POST /customers envía los campos del registro y devuelve el perfil', async (t) => {
  const profile = { id: 42, firstName: 'Javiera', greenPoints: 0 };
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json(profile, { status: 201 }),
  );
  const input = {
    email: ' Javiera@Ejemplo.test ',
    firstName: ' Javiera ',
    password: ' Clave1234! ',
    privacyAccepted: true,
  };

  assert.deepEqual(await createCustomer(input), profile);
  assert.equal(fetchMock.mock.callCount(), 1);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname, '/customers');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(options.body), {
    ...input,
    email: 'javiera@ejemplo.test',
    firstName: 'Javiera',
  });
});

test('POST /customers conserva el 409 cuando el correo ya está registrado', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'Correo ya registrado' }, { status: 409 }),
  );

  await assert.rejects(
    createCustomer({
      firstName: 'Javiera',
      email: 'javiera@ejemplo.test',
      password: 'Clave1234!',
      privacyAccepted: true,
    }),
    (error) => error instanceof ApiError && error.status === 409,
  );
});

test('POST /auth/login valida credenciales y entrega el JWT y el usuario', async () => {
  const { access_token, user } = await login(
    ' Maria@BuenOrigen.test ',
    'CustomerTest2026!',
  );
  assert.ok(access_token);
  assert.equal(user.firstName, 'María');
  assert.equal(user.role, 'CUSTOMER');
  assert.equal(user.password, undefined);
  await assert.rejects(
    login('maria@buenorigen.test', 'incorrecta1'),
    (error) => error instanceof ApiError &&
      error.status === 401 &&
      /incorrectos/.test(error.message),
  );
  await assert.rejects(
    login('no-es-un-correo', 'algo'),
    (error) => error instanceof ApiError && error.status === 400,
  );
});

test('Las fichas de todas las categorías conservan descripción, precio y enlace propio', () => {
  for (const category of categories) {
    const product = products.find(
      (product) => product.department === category.id,
    );
    const html = render(
      Product,
      productUrl(product),
      '/productos/:category/producto',
    );
    assert.ok(html.includes(product.description), product.name);
    assert.ok(html.includes(product.name), product.name);
    assert.doesNotMatch(html, /Producto no encontrado/);
    assert.ok(html.includes(`href="/productos/${category.id}"`));
  }
});

test('Los productos se agregan con la primera variante disponible', () => {
  for (const product of products) {
    const item = quickSelection(product);
    assert.notEqual(item.size, 'Por elegir', product.name);
    assert.notEqual(item.color, 'Por elegir', product.name);
    assert.ok(item.size && item.color);
  }
  assert.equal(
    quickSelection(products.find((product) => product.name === 'Polera Aurora'))
      .size,
    's',
  );
});

test('Una ficha no acepta un producto de otra categoría', () => {
  const html = render(
    Product,
    '/productos/alimentos/producto?name=Polera%20Aurora',
    '/productos/:category/producto',
  );
  assert.match(html, /Producto no encontrado/);
  assert.doesNotMatch(html, /Agregar a carrito/);
});

const { productImages } = await server.ssrLoadModule(
  '/src/data/productImages.ts',
);

test('Todos los productos tienen una fotografía local y texto alternativo', async () => {
  for (const product of products) {
    const image = productImages[product.name];
    assert.ok(image, product.name);
    assert.match(
      image.src,
      /^\/img\/(?:products\/\d+\.jpg|hito3\/[a-z-]+\.png)$/,
    );
    assert.ok(image.alt.includes(product.name));
    const data = await readFile(
      new URL('../public' + image.src, import.meta.url),
    );
    assert.ok(data.length > 1000, product.name);
    const signature = image.src.endsWith('.png') ? '89504e470d0a1a0a' : 'ffd8';
    assert.equal(
      data.subarray(0, signature.length / 2).toString('hex'),
      signature,
      product.name,
    );
  }
});

test('La imagen pública se resuelve contra el backend y se comparte por UUID', async (t) => {
  const fileId = '9e01962e-07be-47c9-98af-efd120157550';
  const path = '/public/productos/2026/12/imagen.png';
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: fileId, url: path, mimeType: 'image/png' }),
  );
  const expected = new URL(path, process.env.VITE_API_URL).href;

  assert.deepEqual(
    await Promise.all([getProductImageUrl(fileId), getProductImageUrl(fileId)]),
    [expected, expected],
  );
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(
    new URL(fetchMock.mock.calls[0].arguments[0]).pathname,
    '/files/' + fileId,
  );
});

test('La tarjeta del catálogo enlaza a la ficha con variantes y muestra la foto del producto', async () => {
  const product = products.find((product) => product.name === 'Polera Aurora');
  const source = productImages[product.name].src;
  const { content } = await getProducts({ search: product.name });
  const apiProduct = content.find((item) => item.name === product.name);
  const card = render(CatalogProductCard, '/', '*', { product: apiProduct });
  const href = card.match(/<a\s[^>]*href="([^"]+)"/)?.[1];
  assert.equal(
    href,
    productUrl({ ...product, productId: apiProduct.id }).replace('&', '&amp;'),
  );
  const detail = render(
    Product,
    productUrl(product),
    '/productos/:category/producto',
  );
  assert.match(detail, /TALLA/);
  assert.match(detail, /COLOR/);
  assert.match(detail, /<select/);
  assert.match(detail, /Agregar a carrito/i);
  const withoutAttributes = render(CatalogProductCard, '/', '*', {
    product: { ...apiProduct, attributes: [] },
  });
  assert.doesNotMatch(
    withoutAttributes,
    /Atributos sustentables|Sin información/,
  );
  assert.ok(card.includes(`src="${source}"`));
  assert.ok(detail.includes(`src="${source}"`));
});

const { shippingSchema } = await server.ssrLoadModule(
  '/src/pages/shippingSchema.ts',
);
const validShipping = {
  firstName: ' Ana María Isabel ',
  lastName: 'Pérez',
  email: 'ana@example.com',
  rut: '12.345.678-5',
  phone: '+56 9 1234 5678',
  commune: 'Santiago',
  street: 'Los Aromos',
  number: '120',
  noNumber: false,
  unit: '',
  postalCode: '',
  instructions: '',
};

test('Zod valida contacto y dirección y limpia espacios', () => {
  const result = shippingSchema.safeParse(validShipping);
  assert.equal(result.success, true);
  assert.equal(result.data.firstName, 'Ana María Isabel');
  for (const [field, value] of Object.entries({
    firstName: '   ',
    lastName: '',
    email: 'correo',
    rut: '12.345.678-9',
    phone: '123',
    commune: '',
    street: ' ',
    number: '',
    postalCode: '123',
  })) {
    const invalid = shippingSchema.safeParse({
      ...validShipping,
      [field]: value,
    });
    assert.equal(invalid.success, false, field);
    assert.ok(
      invalid.error.issues.some((issue) => issue.path[0] === field),
      field,
    );
  }
});

test('Zod exige al menos tres letras en el nombre', () => {
  for (const firstName of ['', 'C', 'Ca', ' Ca ']) {
    assert.equal(
      shippingSchema.safeParse({ ...validShipping, firstName }).success,
      false,
    );
  }
  for (const firstName of ['Ana', 'Carlos', 'Carlos Ortiz']) {
    assert.equal(
      shippingSchema.safeParse({ ...validShipping, firstName }).success,
      true,
    );
  }
});

test('El formulario comienza sin datos precargados', () => {
  const html = render(ShippingForm, '/checkout', '*', {
    confirm: noop,
    noNumber: false,
    setNoNumber: noop,
  });
  for (const name of ['firstName', 'lastName', 'email', 'rut', 'phone']) {
    const input = html.match(
      new RegExp(`<input[^>]*name="${name}"[^>]*>`),
    )?.[0];
    assert.ok(input);
    assert.doesNotMatch(input, /value="[^"]+"/);
    assert.match(input, /placeholder=/);
  }
});

test('Zod permite dirección sin número y código postal opcional', () => {
  assert.equal(
    shippingSchema.safeParse({
      ...validShipping,
      number: '',
      noNumber: true,
      postalCode: '8320000',
    }).success,
    true,
  );
  assert.equal(
    shippingSchema.safeParse({
      ...validShipping,
      phone: '912345678',
      rut: '123456785',
    }).success,
    true,
  );
});

const { Search } = await server.ssrLoadModule('/src/pages/Search.tsx');
const { Header } = await server.ssrLoadModule(
  '/src/components/Header/Header.tsx',
);
test('El ícono de cuenta abre el acceso o Mis compras según la sesión', () => {
  const props = { openCart: noop };
  const guest = render(Header, '/', '*', props);
  assert.match(guest, /aria-label="Iniciar sesión" href="\/acceso"/);

  const signedIn = render(Header, '/', '*', props, {
    ...account,
    user: { id: 'cliente-1', name: 'María', points: 30000 },
  });
  assert.match(signedIn, /aria-label="Mi cuenta" href="\/mi-cuenta\/compras"/);
  assert.doesNotMatch(signedIn, /href="\/acceso"/);
  assert.match(signedIn, /¡Hola María!/);
  assert.match(
    signedIn.replace(/<!--.*?-->/g, ''),
    /Tienes: 30\.000 Puntos Verdes/,
  );
  assert.match(signedIn, /href="\/mi-cuenta\/puntos-verdes"/);
  assert.doesNotMatch(guest, /Tienes:/);
});

test('El buscador habilitado envía la consulta a resultados', () => {
  const html = render(Header, '/', '*', { openCart: noop });
  assert.match(html, /action="\/buscar"/);
  assert.match(html, /name="q"/);
  assert.match(html, /role="search"/);
});
test('Búsqueda sin resultados presenta ilustración y recomendaciones', () => {
  const html = render(Search, '/buscar?q=producto-inexistente-xyz');
  assert.match(html, /No encontramos tu producto/);
  assert.match(html, /Productos Recomendados/);
  assert.match(html, /Reseñas de nuestros clientes/);
  assert.match(html, /empty-illustration/);
});
test('La búsqueda ignora tildes y devuelve fichas de productos', () => {
  const html = render(Search, '/buscar?q=algodon');
  assert.match(html, /Resultados de búsqueda/);
  assert.match(html, /shop-card/);
  assert.doesNotMatch(html, /No encontramos tu producto/);
  assert.ok(
    html.indexOf('Resultados de búsqueda') <
      html.indexOf('Reseñas de nuestros clientes'),
  );
  assert.match(html, /Reseñas de nuestros clientes/);
});
test('El carrito vacío presenta ilustración y acción para seguir comprando', () => {
  const html = render(Cart, '/carrito', '*', { openAuth: noop });
  assert.match(html, /empty-illustration/);
  assert.match(html, /Seguir comprando/);
  assert.doesNotMatch(html, /Guardados para después/);
});

const { Layout } = await server.ssrLoadModule('/src/components/Layout.tsx');
test('Carrito y panel lateral muestran variantes sin edición y permiten eliminar productos', ({ mock, }) => {
  const cart = [
    { name: 'Polera Aurora', price: 13990, qty: 1, size: 's', color: 'negro' },
  ];
  mock.method(cartStore, 'getInitialState', () => ({
    ...cartStore.getState(),
    cart,
  }));
  for (const [Component, props] of [
    [Cart, { openAuth: noop }],
    [Layout, { layer: 'cart', setLayer: noop }],
  ]) {
    const html = render(Component, '/carrito', '*', props);
    assert.ok(html.includes('<dt>Talla:</dt><dd>s</dd>'));
    assert.ok(html.includes('<dt>Color:</dt><dd>negro</dd>'));
    assert.match(html, /aria-label="Eliminar Polera Aurora"/);
    assert.doesNotMatch(html, /<select/);
    assert.doesNotMatch(html, />\s*Editar\s*</);
    if (Component === Layout) {
      assert.match(html, /recommendation-carousel/);
      assert.ok(
        html.indexOf('drawer-item') < html.indexOf('recommendation-carousel'),
      );
    }
  }
});

test('El resumen conserva precios antiguos y calcula descuentos reales del catálogo', () => {
  const state = {
    cart: [
      {
        name: 'Producto con descuento',
        price: 8000,
        originalPrice: 10000,
        qty: 2,
      },
      { name: 'Producto guardado antes del cambio', price: 5000, qty: 1 },
    ],
  };
  assert.equal(selectCartSubtotal(state), 25000);
  assert.equal(selectCartTotal(state), 21000);
});
