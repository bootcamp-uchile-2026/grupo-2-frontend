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
const { AccountContext, passwordValid } = await server.ssrLoadModule(
  '/src/store/account.ts',
);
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
const { productImages } = await server.ssrLoadModule(
  '/src/data/productImages.ts',
);
const { shippingSchema } = await server.ssrLoadModule(
  '/src/pages/shippingSchema.ts',
);
const { Search } = await server.ssrLoadModule('/src/pages/Search.tsx');
const { Header } = await server.ssrLoadModule(
  '/src/components/Header/Header.tsx',
);
const { Layout } = await server.ssrLoadModule('/src/components/Layout.tsx');
const schema = await server.ssrLoadModule(
  '/src/pages/producer/productSchema.ts',
);
const { validateProduct, toFormValues, finalPrice, emptyProduct } = schema;
const producerApi = await server.ssrLoadModule('/src/api/producer.ts');
const { login: apiLogin } = await server.ssrLoadModule('/src/api/client.ts');
const { acceptImageFiles } = await server.ssrLoadModule(
  '/src/components/producer/productImages.ts',
);
const { ProductEditor } = await server.ssrLoadModule(
  '/src/pages/producer/ProductEditor.tsx',
);
const { ProducerLayout, ProducerPlaceholder } = await server.ssrLoadModule(
  '/src/components/producer/ProducerLayout.tsx',
);
const { ProductList, InventoryFilters } = await server.ssrLoadModule(
  '/src/pages/producer/ProductList.tsx',
);
const { destinationFor } = await server.ssrLoadModule('/src/store/account.ts');
const adminApi = await server.ssrLoadModule('/src/api/admin.ts');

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

test('Contraseñas débiles se rechazan', async () => {
  assert.equal(passwordValid('abc'), false);
  assert.equal(passwordValid('abcdefgh'), false);
  assert.equal(passwordValid('12345678'), false);
  assert.equal(passwordValid('BuenOrigen2026'), true);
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

test('Decoración y Artesanías conserva la ruta y el icono de la categoría en singular', async () => {
  const slug = categorySlug('Decoración y Artesanías');
  assert.equal(slug, 'decoracion-y-artesania');
  assert.equal(slug, categorySlug('Decoración y Artesanía'));
  assert.ok(
    (await readFile('public/img/home-figma/category-decor.svg')).length > 0,
  );
});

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

test('POST /auth/login/web valida credenciales y solo devuelve el perfil', async (t) => {
  browserCookies(t);
  const { access_token, user } = await login(
    ' Maria@BuenOrigen.test ',
    'CustomerTest2026!',
  );
  assert.equal(access_token, undefined);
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
  assert.match(detail, /role="group" aria-label="Talla"/);
  assert.doesNotMatch(detail, /aria-label="Color"|<select/);
  assert.match(detail, /Añadir a carrito/i);
  assert.match(card, /Añadir a carrito/);
  assert.doesNotMatch(card, /quick-add/);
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

// Node fetch no mantiene cookies entre llamadas. Simulamos un navegador aislado por prueba.
function browserCookies(t) {
  const original = globalThis.fetch;
  let cookie = '';
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers.Authorization, undefined);
    const result = await original(url, {
      ...init,
      headers: { ...init.headers, ...(cookie ? { Cookie: cookie } : {}) },
    });
    const header = result.headers.get('set-cookie');
    if (header) {
      assert.match(header, /HttpOnly/i);
      cookie = header.split(';')[0];
    }
    return result;
  });
}
const producerAccount = {
  ...account,
  user: { id: '5', name: 'Ignacio', role: 'PRODUCER', producerId: 4 },
};
const validProduct = {
  ...emptyProduct,
  name: 'Oatlove',
  categoryId: '1',
  stock: 5,
  tags: [5, 6],
  description: 'Cereal orgánico elaborado con solo 3 ingredientes.',
  price: '$5.990',
  discount: '10%',
  materials: 'Avena, Maíz y Miel',
};

test('El borrador sigue CreateProductDto; publicar exige además stock, descripción completa e imagen', () => {
  assert.deepEqual(validateProduct(validProduct, 'draft', 0), {});
  assert.deepEqual(validateProduct(validProduct, 'publish', 1), {});
  assert.deepEqual(
    Object.keys(
      validateProduct({ ...emptyProduct, name: 'Oa' }, 'draft', 0),
    ).sort(),
    ['categoryId', 'description', 'name', 'price'],
  );
  const publish = validateProduct(
    { ...validProduct, stock: 0, description: 'Corta' },
    'publish',
    0,
  );
  assert.deepEqual(Object.keys(publish).sort(), [
    'description',
    'images',
    'stock',
  ]);
  assert.match(
    validateProduct({ ...validProduct, name: 'a'.repeat(201) }, 'draft', 0)
      .name,
    /200/,
  );
});

test('El descuento debe ser superior a 0, inferior a 100 y dejar un precio final menor', () => {
  assert.equal(
    validateProduct({ ...validProduct, discount: '0%' }, 'draft', 0).discount,
    'Debe ser superior a 0',
  );
  assert.equal(
    validateProduct({ ...validProduct, discount: '100' }, 'draft', 0).discount,
    'Debe ser inferior a 100',
  );
  assert.match(
    validateProduct(
      { ...validProduct, price: '$10', discount: '1%' },
      'draft',
      0,
    ).discount,
    /precio final/,
  );
  assert.equal(finalPrice('$5.990', '10%'), 5391);
  assert.equal(finalPrice('$5.990', ''), 5990);
});

test('Los detalles especializados solo incluyen los campos que admite cada categoría', () => {
  assert.deepEqual(schema.toDetails(validProduct), {
    ingredients: 'Avena, Maíz y Miel',
  });
  assert.deepEqual(schema.toDetails({ ...validProduct, categoryId: '4' }), {
    composition: 'Avena, Maíz y Miel',
  });
  assert.deepEqual(
    schema.toDetails({ ...validProduct, categoryId: '6', size: 'M' }),
    { material: 'Avena, Maíz y Miel', size: 'M', color: null },
  );
  assert.deepEqual(
    schema.toDetails({ ...validProduct, categoryId: '7', color: 'Rojo' }),
    { material: 'Avena, Maíz y Miel', size: null },
  );
  assert.equal(
    schema.toDetails({ ...validProduct, categoryId: '5' }),
    undefined,
  );
  assert.equal(
    'details' in
      schema.toCreateInput({ ...validProduct, categoryId: '5' }, false),
    false,
  );
});

test('La oferta se envía con inicio y término, y se conserva si no cambia', () => {
  const now = new Date('2026-12-23T12:00:00.000Z');
  assert.deepEqual(schema.offerChanges(5391, null, now), {
    offerPrice: 5391,
    offerStartAt: '2026-12-23T12:00:00.000Z',
    offerEndAt: '2027-12-23T12:00:00.000Z',
  });
  const product = {
    configuredOfferPrice: 5391,
    offerStartAt: '2026-12-01T00:00:00.000Z',
    offerEndAt: '2027-06-01T00:00:00.000Z',
  };
  assert.deepEqual(schema.offerChanges(5391, product, now), {});
  assert.deepEqual(schema.offerChanges(4990, product, now), {
    offerPrice: 4990,
    offerStartAt: product.offerStartAt,
    offerEndAt: product.offerEndAt,
  });
  assert.deepEqual(schema.offerChanges(null, product, now), {
    offerPrice: null,
    offerStartAt: null,
    offerEndAt: null,
  });
  assert.deepEqual(
    schema.offerChanges(null, { configuredOfferPrice: null }, now),
    {},
  );
});

test('Las imágenes aceptan JPG o PNG de hasta 5 MB y máximo tres', () => {
  const png = new File(['x'], 'a.png', { type: 'image/png' });
  const gif = new File(['x'], 'b.gif', { type: 'image/gif' });
  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'c.jpg', {
    type: 'image/jpeg',
  });
  const { accepted, errors } = acceptImageFiles([png, gif, big, png, png], 2);
  assert.equal(accepted.length, 2);
  assert.equal(errors.length, 3);
  assert.match(errors[0], /JPG ni PNG/);
  assert.match(errors[1], /5 MB/);
  assert.match(errors[2], /hasta 3/);
});

test('Sin cookie la API responde 401 y con otra tienda 403', async (t) => {
  browserCookies(t);
  const input = schema.toCreateInput(validProduct, false);
  await assert.rejects(
    producerApi.createProduct(4, input),
    (error) => error.status === 401 && /sesión expiró/.test(error.message),
  );
  await apiLogin('maria@buenorigen.test', 'CustomerTest2026!');

  await assert.rejects(
    producerApi.createProduct(4, input),
    (error) => error.status === 403,
  );
});

test('El productor crea, configura la oferta, publica y administra las imágenes', async (t) => {
  browserCookies(t);
  const producer = await apiLogin(
    'saboresdelatierra@buenorigen.test',
    'ProducerTest2026!',
  );
  assert.equal(producer.user.role, 'PRODUCER');

  const created = await producerApi.createProduct(
    4,
    schema.toCreateInput(validProduct, false),
  );
  assert.equal(created.isActive, false);
  const inventory = await producerApi.getInventory(4);
  assert.ok(inventory.some((item) => item.id === created.id && !item.isActive));
  assert.ok(inventory.every((item) => item.producerId === 4));
  await assert.rejects(producerApi.getInventory(2), { status: 403 });
  assert.equal(created.categoryName, 'Alimentos');
  assert.deepEqual(created.sustainabilityAttributeIds, [5, 6]);
  await assert.rejects(
    producerApi.updateProduct(4, created.id, { offerPrice: 5391 }),
    (error) => error.status === 409 && /fecha/.test(error.message),
  );
  await assert.rejects(
    producerApi.updateProduct(4, created.id, { details: { size: 'M' } }),
    (error) => error.status === 409,
  );
  await assert.rejects(
    producerApi.createProduct(4, {
      ...schema.toCreateInput(validProduct, false),
      sustainabilityAttributeIds: [99],
    }),
    (error) => error.status === 409,
  );
  const offer = await producerApi.updateProduct(
    4,
    created.id,
    schema.offerChanges(5391, null),
  );
  assert.equal(offer.finalPrice, 5391);
  assert.equal(offer.configuredOfferPrice, 5391);
  assert.deepEqual(toFormValues(offer), validProduct);
  const file = new File([new Uint8Array([137, 80, 78, 71])], 'oatlove.png', {
    type: 'image/png',
  });
  const first = await producerApi.uploadProductImage(4, created.id, file);
  const second = await producerApi.uploadProductImage(4, created.id, file);
  assert.equal(first.isPrimary, true);
  assert.equal(
    (await producerApi.setPrimaryProductImage(4, created.id, second.id))
      .isPrimary,
    true,
  );
  await producerApi.deleteProductImage(4, created.id, first.id);
  const published = await producerApi.updateProduct(
    4,
    created.id,
    schema.toUpdateInput(validProduct, true, offer),
  );
  assert.equal(published.isActive, true);
  assert.equal(published.configuredOfferPrice, 5391);
  assert.deepEqual(
    published.images.map((image) => image.id),
    [second.id],
  );
  assert.equal(published.primaryImageFileId, second.fileId);
  assert.match(
    await producerApi.getFileUrl(second.fileId),
    /^http:\/\/localhost:\d+\/public\/productos\/[\w-]+$/,
  );
  await assert.rejects(
    producerApi.getManagedProduct(4, 99999),
    (error) => error.status === 404,
  );
});

test('El portal pide ingresar con una cuenta de productor', () => {
  const html = render(
    ProducerLayout,
    '/productores/productos/nuevo',
    '/productores/*',
  );
  assert.match(html, /Ingresa como productor/);
  assert.match(
    html,
    /href="\/acceso\?continuar=%2Fproductores%2Fproductos%2Fnuevo"/,
  );
  assert.doesNotMatch(
    render(
      ProducerLayout,
      '/productores/productos/nuevo',
      '/productores/*',
      {},
      producerAccount,
    ),
    /Ingresa como productor/,
  );
});

test('Nuevo Producto muestra el formulario, las imágenes y las acciones del diseño', () => {
  const html = render(
    ProductEditor,
    '/productores/productos/nuevo',
    '/productores/productos/nuevo',
    {},
    producerAccount,
  );
  for (const text of [
    'Nuevo Producto',
    'Guardar Borrador',
    'Publicar',
    'Información de producto',
    'Nombre del producto',
    'Stock *',
    'Etiquetas sustentables',
    'Selecciona tus etiquetas',
    'Precio (CLP)*',
    'Descuento',
    'Precio final',
    'Materiales / Ingredientes',
    'Subir Imagen',
    'JPG o PNG',
    'Variantes, Tallas, Colores',
    '*Campos obligatorios para publicar',
  ]) {
    assert.ok(html.includes(text), text);
  }
  assert.match(
    html,
    /<a href="\/productores\/productos"[^>]*>Mis productos<\/a>/,
  );
  assert.doesNotMatch(html, /Guardar cambios/);
  assert.equal(
    render(
      ProductEditor,
      '/productores/productos/nuevo',
      '/productores/productos/nuevo',
    ),
    '',
  );
});

test('Mis productos espera al inventario antes de indicar que está vacío', () => {
  const html = render(
    ProductList,
    '/productores/productos',
    '/productores/productos',
    {},
    producerAccount,
  );
  assert.match(html, /Cargando mis productos/);
  assert.doesNotMatch(html, /Tu primer producto/);
  assert.doesNotMatch(html, /<table/);
});

test('La misma pantalla de acceso envía a productores a su portal y a clientes a la tienda', () => {
  assert.equal(
    destinationFor({ role: 'PRODUCER' }, '/'),
    '/productores/productos',
  );
  assert.equal(
    destinationFor({ role: 'PRODUCER' }, '/checkout'),
    '/productores/productos',
  );
  assert.equal(
    destinationFor({ role: 'PRODUCER' }, '/productores/productos/nuevo'),
    '/productores/productos/nuevo',
  );
  assert.equal(destinationFor({ role: 'CUSTOMER' }, '/checkout'), '/checkout');
  assert.equal(
    destinationFor({ role: 'CUSTOMER' }, '/productores/productos'),
    '/',
  );
  assert.equal(destinationFor({}, '/'), '/');
});

test('Solo ADMIN vuelve a una ruta administrativa después del login', () => {
  assert.equal(destinationFor({ role: 'ADMIN' }, '/'), '/admin');
  assert.equal(
    destinationFor({ role: 'ADMIN' }, '/admin/pedidos/8'),
    '/admin/pedidos/8',
  );
  assert.equal(destinationFor({ role: 'CUSTOMER' }, '/admin'), '/');
  assert.equal(
    destinationFor({ role: 'PRODUCER' }, '/admin'),
    '/productores/productos',
  );
});

test('El despacho requiere todos los artículos preparados y respeta estados finales', () => {
  const order = {
    status: 'PREPARING',
    items: [{ isPrepared: true }, { isPrepared: false }],
  };
  assert.equal(adminApi.nextStep(order), undefined);
  order.items[1].isPrepared = true;
  assert.equal(adminApi.nextStep(order)[0], 'SHIPPED');
  assert.equal(adminApi.nextStep({ status: 'CANCELLED' }), undefined);
  assert.equal(adminApi.nextStep({ status: 'DELIVERED' }), undefined);
});

test('Administración usa cookies y envía solo los cambios por PATCH', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push([
      new URL(url).pathname,
      init.method,
      init.credentials,
      JSON.parse(init.body),
    ]);
    return Response.json({});
  });

  await adminApi.setAccess(5, false);
  await adminApi.editProducer(5, { firstName: 'Ana' });
  await adminApi.changeStatus(7, 'PREPARING');
  assert.deepEqual(calls, [
    ['/producers/5/status', 'PATCH', 'include', { isActive: false }],
    ['/producers/5/profile', 'PATCH', 'include', { firstName: 'Ana' }],
    ['/orders/7/status', 'PATCH', 'include', { status: 'PREPARING' }],
  ]);
});

test('Las secciones secundarias del portal no ofrecen crear productos', () => {
  for (const title of ['Inicio', 'Ventas', 'Marketing', 'Mi perfil', 'Ayuda']) {
    const html = renderToString(
      createElement(
        MemoryRouter,
        null,
        createElement(ProducerPlaceholder, { title }),
      ),
    );
    assert.ok(html.includes(title));
    assert.match(html, /Esta sección del portal estará disponible pronto/);
    assert.doesNotMatch(html, /<form|<button|<table/);
    assert.doesNotMatch(html, /Nuevo Producto|productos\/nuevo/i);
  }
});

test('Inventario consulta cada página con cookies, sin recuperar registros del navegador', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/producers/4/products/manage');
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers.Authorization, undefined);
    assert.equal(init.cache, 'no-store');
    const page = Number(parsed.searchParams.get('page'));
    return Response.json({
      page,
      totalPages: 2,
      totalElements: 2,
      content: [{ id: page + 1, producerId: 4, isActive: page === 0 }],
    });
  });
  assert.deepEqual(
    (await producerApi.getInventory(4)).map((p) => p.id),
    [1, 2],
  );
  mock.mock.mockImplementation(async () => Response.json({ message: 'No autorizado' }, { status: 403 }),
  );
  await assert.rejects(producerApi.getInventory(4), { status: 403 });
  mock.mock.mockImplementation(async () => Response.json({ content: [], page: 0, totalPages: 1, totalElements: 3 }),
  );
  await assert.rejects(producerApi.getInventory(4), { status: 502 });
});

test('Perfil, estadísticas y preparación utilizan el identificador del productor y cookies', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers.Authorization, undefined);
    calls.push([init.method ?? 'GET', new URL(url).pathname, init.body]);
    return Response.json({
      page: 0,
      totalPages: 0,
      totalElements: 0,
      content: [],
    });
  });
  await producerApi.getProfile(4);
  await producerApi.saveProfile(4, { phone: '123' });
  await producerApi.getStatistics(4);
  await producerApi.getOrders(4);
  await producerApi.getOrder(4, 2);
  await producerApi.prepareItem(4, 2, 7);
  assert.deepEqual(calls, [
    ['GET', '/producers/4/profile', undefined],
    ['PATCH', '/producers/4/profile', '{"phone":"123"}'],
    ['GET', '/producers/4/statistics', undefined],
    ['GET', '/producers/4/orders', undefined],
    ['GET', '/producers/4/orders/2', undefined],
    ['PATCH', '/producers/4/orders/2/items/7/prepare', undefined],
  ]);
});

test('Mis productos solo ofrece búsqueda por nombre o código y Estado', () => {
  const html = renderToString(
    createElement(InventoryFilters, {
      query: '',
      status: '',
      setQuery: () => {},
      setStatusFilter: () => {},
    }),
  );
  assert.match(html, /Buscar por nombre o código/);
  assert.match(html, /id="inventory-status-value">Estado/);
  assert.doesNotMatch(html, /Categoría|categoryId/);
});

test('Las variantes provienen de la ficha aunque dos productos tengan el mismo nombre', async () => {
  const { filterOptions, matchesVariants, defaultFilters } =
    await server.ssrLoadModule('/src/data/catalogFilters.ts');
  const entries = ['Rojo', 'Verde'].map((color, id) => ({
    id,
    name: 'Polera Trip',
    details: { color, size: 'XS, M' },
  }));
  assert.deepEqual(filterOptions(entries, '').colors, ['Rojo', 'Verde']);
  const filter = { ...defaultFilters, colors: ['verde'], size: 'M' };
  assert.deepEqual(
    entries.filter((entry) => matchesVariants(entry, filter)),
    [entries[1]],
  );
});

test('Las etiquetas conservan los nombres de backend y los tonos de cada grupo', async () => {
  const { EcoTags } = await server.ssrLoadModule('/src/components/EcoTags.tsx');
  const html = renderToString(
    createElement(EcoTags, { tags: ['Envase reciclable', 'Comercio justo'] }),
  );
  assert.match(html, /class="composition".*Envase reciclable/);
  assert.match(html, /class="ethical".*Comercio justo/);
  assert.equal(renderToString(createElement(EcoTags, { tags: [] })), '');
});

test('Nuestros Productores separa los catálogos y permite encontrar un negocio en sus categorías secundarias', async () => {
  const { groupProducers } = await server.ssrLoadModule(
    '/src/api/publicProducers.ts',
  );
  const { ProducerDirectory } = await server.ssrLoadModule(
    '/src/pages/OurProducers.tsx',
  );
  const profiles = groupProducers(
    [
      { id: 5, businessName: 'Huerto Vivo' },
      { id: 6, businessName: 'Otro negocio' },
      { id: 7, businessName: 'Sin productos' },
    ],
    [
      { producerId: 5, categoryId: 3 },
      { producerId: 6, categoryId: 1 },
      { producerId: 5, categoryId: 2 },
      { producerId: 5, categoryId: 3 },
    ],
  );
  assert.deepEqual(
    profiles.map((p) => p.id),
    [6, 5, 7],
  );
  assert.deepEqual(profiles[1].categories, [3, 2]);
  assert.deepEqual(
    profiles[1].products.map((p) => p.producerId),
    [5, 5, 5],
  );
  assert.equal(profiles[2].products.length, 0);
  const html = render(
    ProducerDirectory,
    '/nuestros-productores?categoria=2',
    '*',
    { profiles },
  );
  assert.match(html, /Huerta Viva/);
  assert.match(html, /href="\/nuestros-productores\/5\?categoria=2"/);
  assert.doesNotMatch(html, /Otro negocio|Sin productos/);
});

test('Autenticación web usa cookies en Google, recuperación, cambio de clave y cierre', async (t) => {
  const client = await server.ssrLoadModule('/src/api/client.ts');
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers.Authorization, undefined);
    calls.push([
      new URL(url).pathname,
      init.method,
      init.body && JSON.parse(init.body),
    ]);
    return new Response(null, { status: 204 });
  });
  await client.googleLogin('credential', true);
  await client.forgotPassword(' Ana@Example.test ');
  await client.resetPassword('one-use', 'new');
  await client.changeCustomerPassword(4, 'old', 'new');
  await client.logoutWeb();
  assert.deepEqual(calls, [
    [
      '/auth/google/web',
      'POST',
      { idToken: 'credential', privacyAccepted: true },
    ],
    ['/auth/forgot-password', 'POST', { email: 'ana@example.test' }],
    ['/auth/reset-password', 'POST', { token: 'one-use', newPassword: 'new' }],
    [
      '/customers/4/password',
      'PATCH',
      { currentPassword: 'old', newPassword: 'new' },
    ],
    ['/auth/logout', 'POST', undefined],
  ]);
});

test('Cerrar sesión invalida el acceso al inventario del productor', async (t) => {
  browserCookies(t);
  const { logoutWeb } = await server.ssrLoadModule('/src/api/client.ts');
  const { user } = await login(
    'saboresdelatierra@buenorigen.test',
    'ProducerTest2026!',
  );
  await producerApi.getInventory(user.producerId);
  await logoutWeb();
  await assert.rejects(producerApi.getInventory(user.producerId), {
    status: 401,
  });
});

test('El enlace de recuperación con token abre el formulario de nueva contraseña', () => {
  const html = render(Recovery, '/recuperar-cuenta?token=one-use');
  assert.match(html, /Crea una nueva contraseña/);
  assert.doesNotMatch(html, /one-use|demostración/);
});

test('La ficha de otro productor también muestra la vista previa y los datos propios', async () => {
  const { ProducerDetail } = await server.ssrLoadModule(
    '/src/pages/OurProducers.tsx',
  );
  const producer = {
    id: 1,
    businessName: 'Origen Textil',
    firstName: 'Antonia',
    lastName: 'Castillo',
    category: 6,
    products: [],
    shortDescription: 'Moda consciente',
    sustainabilityAttributes: [{ name: 'Comercio Justo' }],
  };
  const html = render(ProducerDetail, '/nuestros-productores/1', '*', {
    producer,
  });
  assert.match(html, /Vista previa del video de Origen Textil/);
  assert.match(html, /play.svg/);
  assert.match(html, /Antonia Castillo/);
  assert.match(html, /Comercio Justo/);
  assert.doesNotMatch(html, /Sofía Garrido|Huerta Viva/);
});

test('El proxy sirve las imágenes de Oracle v4 y las rutas públicas anteriores', async () => {
  const { publicImageUrl } = await server.ssrLoadModule('/src/api/client.ts');
  assert.equal(
    publicImageUrl('/files/abc/content', '/api'),
    '/api/files/abc/content',
  );
  assert.equal(
    publicImageUrl('/public/test.png', '/api/'),
    '/api/public/test.png',
  );
  assert.equal(
    publicImageUrl('/files/abc/content', 'https://example.test'),
    'https://example.test/files/abc/content',
  );
});

test('El pie compartido usa los distintivos de Figma de 120 × 40 en todas las rutas', async () => {
  const { Footer } = await server.ssrLoadModule('/src/components/Footer.tsx');
  for (const route of ['/', '/nuestros-productores/5', '/mi-cuenta/compras']) {
    const html = render(Footer, route);
    for (const store of ['google', 'apple']) {
      const src = '/img/home-figma/store-' + store + '.png';
      assert.ok(html.includes('src="' + src + '" width="120" height="40"'));
      const png = await readFile(new URL('../public' + src, import.meta.url));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [120, 40]);
    }
  }
});
