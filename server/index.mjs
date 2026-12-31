// API simulada con el mismo contrato que grupo-2-backend (NestJS), para trabajar sin PostgreSQL.
// Replica `GET /products`, `GET /categories`, `GET /categories/:id`, `POST /auth/login/web`,
// la administración de productos del productor (`/producers/:producerId/products`) y `GET /files/:id`,
// incluyendo la paginación base 0 (page, size, sortBy, sortDirection) y los errores de NestJS.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const db = JSON.parse(
  readFileSync(new URL('./db.json', import.meta.url), 'utf8'),
);

// Las ofertas del catálogo de ejemplo no traen periodo: se consideran vigentes.
for (const product of db.products) {
  if (product.offerPrice != null) {
    product.offerStartAt ??= '2026-01-01T00:00:00.000Z';

    product.offerEndAt ??= '2099-12-31T23:59:59.000Z';
  }
}

const productSortFields = [
  'id',
  'name',
  'price',
  'finalPrice',
  'stock',
  'co2Avoided',
  'createdAt',
];
const categorySortFields = ['id', 'name', 'description'];

class HttpError extends Error {
  constructor(status, message, error) {
    super(Array.isArray(message) ? message.join(', ') : message);

    this.body = { message, error, statusCode: status };
  }
}

const badRequest = (message) => new HttpError(400, message, 'Bad Request');

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });

  res.end(JSON.stringify(body));
}

function integer(params, name, fallback, min, max = Infinity) {
  const raw = params.get(name);

  if (raw === null || raw === '') {
    return fallback;
  }

  const value = Number(raw);
  const errors = [];

  if (!Number.isInteger(value)) {
    errors.push(`${name} must be an integer number`);
  }

  if (value < min) {
    errors.push(`${name} must not be less than ${min}`);
  }

  if (value > max) {
    errors.push(`${name} must not be greater than ${max}`);
  }

  if (errors.length) {
    throw badRequest(errors);
  }

  return value;
}

function paginate(items, params, sortFields) {
  const page = integer(params, 'page', 0, 0);
  const size = integer(params, 'size', 20, 1, 100);
  const sortBy = params.get('sortBy') ?? 'id';
  const sortDirection = params.get('sortDirection') ?? 'ASC';

  if (!['ASC', 'DESC'].includes(sortDirection)) {
    throw badRequest([
      'sortDirection must be one of the following values: ASC, DESC',
    ]);
  }

  if (!sortFields.includes(sortBy)) {
    throw badRequest('Campo de ordenamiento inválido.');
  }

  const direction = sortDirection === 'ASC' ? 1 : -1;
  const sorted = items.toSorted((a, b) => {
    const left = a[sortBy];
    const right = b[sortBy];
    const order =
      typeof left === 'string' ? left.localeCompare(right, 'es') : left - right;

    return order * direction || a.id - b.id;
  });

  return {
    content: sorted.slice(page * size, page * size + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
    sortBy,
    sortDirection,
  };
}

function productSummary(product) {
  const {
    description: _description,
    createdAt: _createdAt,
    offerStartAt: _offerStartAt,
    offerEndAt: _offerEndAt,
    images: _images,
    details: _details,
    sustainabilityAttributeIds: _attributes,
    isActive: _isActive,
    ...summary
  } = product;

  return { ...summary, offerPrice: activeOffer(product) };
}

function listProducts(params) {
  const search = params.get('search')?.trim().toLowerCase();
  const categoryId = integer(params, 'categoryId', undefined, 1);
  const producerId = integer(params, 'producerId', undefined, 1);

  const products = db.products.filter(
    (product) => product.isActive !== false &&
      (!search || product.name.toLowerCase().includes(search)) &&
      (categoryId === undefined || product.categoryId === categoryId) &&
      (producerId === undefined || product.producerId === producerId),
  );
  const result = paginate(products, params, productSortFields);

  return { ...result, content: result.content.map(productSummary) };
}

function findCategory(raw) {
  const id = Number(raw);

  if (!/^-?\d+$/.test(raw)) {
    throw badRequest('Validation failed (numeric string is expected)');
  }

  if (id <= 0) {
    throw badRequest('El identificador debe ser un número entero positivo.');
  }

  const category = db.categories.find((item) => item.id === id);

  if (!category) {
    throw new HttpError(404, 'Categoría no encontrada');
  }

  return category;
}

async function readJson(req) {
  let raw = '';

  for await (const chunk of req) raw += chunk;

  try {
    return JSON.parse(raw || '{}');
  } catch {
    throw badRequest('Unexpected token in JSON body');
  }
}

const sessions = new Map();

async function login(req, res) {
  const body = await readJson(req);
  const errors = [];

  if (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    errors.push('email must be an email');
  }

  if (typeof body.password !== 'string' || !body.password) {
    errors.push('password should not be empty');
  }

  if (errors.length) {
    throw badRequest(errors);
  }

  const email = body.email.trim().toLowerCase();
  const user = db.users.find((account) => account.email === email);

  if (!user || !user.isActive || user.password !== body.password) {
    throw new HttpError(401, 'Credenciales inválidas', 'Unauthorized');
  }

  const { password: _password, isActive: _isActive, ...profile } = user;
  const token = randomUUID();

  sessions.set(token, profile);

  res.setHeader(
    'Set-Cookie',
    'access_token=' + token + '; Path=/; HttpOnly; SameSite=Lax',
  );
  return { user: profile };
}

// JwtAuthGuard + RolesGuard(PRODUCER): 401 sin token válido y 403 si la tienda no es del usuario.
function authorizeProducer(req, producerId) {
  const token = sessionCookie(req);
  const user = token && sessions.get(token);

  if (!user) {
    throw new HttpError(401, 'Unauthorized');
  }

  if (user.role !== 'PRODUCER' || user.producerId !== producerId) {
    throw new HttpError(403, 'Acceso no autorizado.', 'Forbidden');
  }
}

// Administración de productos del productor. Los cambios y las imágenes viven en memoria.
const files = new Map();
const maxImageBytes = 5 * 1024 * 1024;
let nextImageId = 1;

function positiveId(raw, name) {
  const id = Number(raw);

  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`${name} must be a positive integer`);
  }

  return id;
}

function managedProduct(product) {
  const images = (product.images ?? []).toSorted(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const { createdAt: _createdAt, ...summary } = product;

  return {
    ...summary,
    categoryName:
      db.categories.find((category) => category.id === product.categoryId)
        ?.name ?? '',
    isActive: product.isActive !== false,
    offerPrice: activeOffer(product),
    configuredOfferPrice: product.offerPrice,
    offerStartAt: product.offerStartAt ?? null,
    offerEndAt: product.offerEndAt ?? null,
    sustainabilityAttributeIds: product.sustainabilityAttributeIds ?? [],
    details: product.details ?? null,
    images,
    imageFileIds: images.map((image) => image.fileId),
    primaryImageFileId:
      images.find((image) => image.isPrimary)?.fileId ??
      product.primaryImageFileId ??
      null,
  };
}

function ownedProduct(producerId, rawProductId) {
  const productId = positiveId(rawProductId, 'productId');
  const product = db.products.find(
    (item) => item.id === productId && item.producerId === producerId,
  );

  if (!product) {
    throw new HttpError(404, 'Producto no encontrado', 'Not Found');
  }

  return product;
}

// Precio de oferta vigente: el configurado, solo dentro de su periodo.
function activeOffer(product, now = Date.now()) {
  const { offerPrice, offerStartAt, offerEndAt } = product;

  if (offerPrice == null) {
    return null;
  }

  if (offerStartAt && Date.parse(offerStartAt) > now) {
    return null;
  }

  if (offerEndAt && Date.parse(offerEndAt) <= now) {
    return null;
  }

  return offerPrice;
}

function applyPricing(product) {
  const offer = activeOffer(product);

  product.finalPrice = offer ?? product.price;

  product.discountPercentage =
    offer && product.price ? Math.round((1 - offer / product.price) * 100) : 0;

  product.available = product.isActive !== false && product.stock > 0;

  product.greenPoints = Math.round(product.co2Avoided * 100);
}

function productErrors(body, partial) {
  const errors = [];
  const check = (field, valid, message) => {
    if ((!partial || body[field] !== undefined) && !valid(body[field])) {
      errors.push(message);
    }
  };

  check(
    'name',
    (value) => typeof value === 'string' &&
      value.trim().length > 0 &&
      value.length <= 200,
    'name should not be empty and must be shorter than or equal to 200 characters',
  );

  check(
    'description',
    (value) => typeof value === 'string' && value.trim().length > 0,
    'description should not be empty',
  );

  check(
    'price',
    (value) => Number.isInteger(value) && value >= 1,
    'price must not be less than 1',
  );

  check(
    'stock',
    (value) => Number.isInteger(value) && value >= 0,
    'stock must be an integer number not less than 0',
  );

  check(
    'co2Avoided',
    (value) => typeof value === 'number' && value >= 0,
    'co2Avoided must not be less than 0',
  );

  if (body.offerPrice !== undefined && body.offerPrice !== null && (!Number.isInteger(body.offerPrice) || body.offerPrice < 1)) {
    errors.push('offerPrice must not be less than 1');
  }

  for (const field of ['offerStartAt', 'offerEndAt']) {
    if (body[field] !== undefined && body[field] !== null && Number.isNaN(Date.parse(body[field]))) {
      errors.push(`${field} must be a valid ISO 8601 date string`);
    }
  }

  if (body.sustainabilityAttributeIds !== undefined && (!Array.isArray(body.sustainabilityAttributeIds) || body.sustainabilityAttributeIds.some( (id) => !Number.isInteger(id) || id < 1, ))) {
    errors.push(
      'each value in sustainabilityAttributeIds must be an integer number',
    );
  }

  if (errors.length) {
    throw badRequest(errors);
  }
}

const conflict = (message) => new HttpError(409, message, 'Conflict');

// ProductsService.validateSpecializedDetails
const detailFields = {
  Alimentos: ['weightG', 'ingredients', 'allergens', 'expirationDate'],
  'Cuidado personal': ['volumeMl', 'ingredients', 'skinType'],
  'Huerto y jardín': [
    'material',
    'heightCm',
    'widthCm',
    'depthCm',
    'weightG',
    'usageType',
  ],
  'Limpieza del hogar': ['volumeMl', 'composition', 'applicationSurface'],
  'Aromas y bienestar': ['fragrance', 'volumeMl', 'durationHours', 'format'],
  'Ropa y accesorios': ['size', 'color', 'material'],
  Mascotas: ['petType', 'size', 'weightG', 'material'],
  'Decoración y artesanía': [
    'material',
    'heightCm',
    'widthCm',
    'depthCm',
    'color',
    'weightG',
  ],
};

function validateBusinessRules(body, categoryId) {
  const category = db.categories.find((item) => item.id === categoryId);

  for (const [field, value] of Object.entries(body.details ?? {})) {
    if (value !== undefined && !detailFields[category?.name]?.includes(field)) {
      throw conflict(
        `El atributo ${field} no corresponde a la categoría ${category?.name}.`,
      );
    }
  }

  if (body.sustainabilityAttributeIds?.some( (id) => !db.sustainabilityAttributes.some((attribute) => attribute.id === id), )) {
    throw conflict('Uno o más atributos de sustentabilidad no existen.');
  }
}

// ProductsService.validateOffer
function validateOffer(product) {
  const { price, offerPrice, offerStartAt, offerEndAt } = product;

  if (offerPrice === null && offerStartAt === null && offerEndAt === null) {
    return;
  }

  if (offerPrice === null || offerStartAt === null || offerEndAt === null) {
    throw conflict(
      'La oferta debe incluir precio, fecha de inicio y fecha de término.',
    );
  }

  if (offerPrice <= 0 || offerPrice >= price) {
    throw conflict(
      'El precio de oferta debe ser mayor que cero y menor que el precio normal.',
    );
  }

  if (Date.parse(offerEndAt) <= Date.parse(offerStartAt)) {
    throw conflict(
      'La fecha de término de la oferta debe ser posterior a la fecha de inicio.',
    );
  }
}

async function createManagedProduct(req, producerId) {
  const body = await readJson(req);

  productErrors(body, false);

  if (!db.categories.some((category) => category.id === body.categoryId)) {
    throw new HttpError(404, 'Categoría no encontrada', 'Not Found');
  }

  validateBusinessRules(body, body.categoryId);

  const product = {
    id: Math.max(0, ...db.products.map((item) => item.id)) + 1,
    name: body.name.trim(),
    description: body.description,
    producerId,
    producerName:
      db.producers?.find((item) => item.id === producerId)?.name ??
      db.products.find((item) => item.producerId === producerId)
        ?.producerName ??
      'Emprendimiento local',
    categoryId: body.categoryId,
    price: body.price,
    offerPrice: null,
    offerStartAt: null,
    offerEndAt: null,
    stock: body.stock,
    co2Avoided: body.co2Avoided,
    isActive: body.isActive ?? true,
    sustainabilityAttributeIds: body.sustainabilityAttributeIds ?? [],
    details: body.details ?? null,
    rating: null,
    reviewCount: 0,
    primaryImageFileId: null,
    images: [],
    createdAt: new Date().toISOString(),
  };

  applyPricing(product);

  db.products.push(product);

  return managedProduct(product);
}

async function updateManagedProduct(req, product) {
  const body = await readJson(req);

  productErrors(body, true);

  validateBusinessRules(body, product.categoryId);

  const next = { ...product };

  for (const field of [
    'name',
    'description',
    'price',
    'stock',
    'co2Avoided',
    'isActive',
    'offerPrice',
    'offerStartAt',
    'offerEndAt',
    'sustainabilityAttributeIds',
  ]) {
    if (body[field] !== undefined) {
      next[field] = field === 'name' ? body.name.trim() : body[field];
    }
  }

  if (body.details !== undefined) {
    next.details = { ...product.details, ...body.details };
  }

  next.offerStartAt ??= null;

  next.offerEndAt ??= null;

  validateOffer(next);

  Object.assign(product, next);

  applyPricing(product);

  return managedProduct(product);
}

async function readBuffer(req) {
  const chunks = [];

  for await (const chunk of req) chunks.push(chunk);

  return Buffer.concat(chunks);
}

async function uploadProductImage(req, product) {
  const body = await readBuffer(req);

  if (body.length > maxImageBytes + 4096) {
    throw new HttpError(
      413,
      'El archivo supera el tamaño permitido',
      'Payload Too Large',
    );
  }

  const form = await new Response(body, {
    headers: { 'Content-Type': req.headers['content-type'] ?? '' },
  })
    .formData()
    .catch(() => null);
  const file = form?.get('file');

  if (!file || typeof file === 'string') {
    throw badRequest('file is required');
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw badRequest('Formato de imagen no permitido');
  }

  if (file.size > maxImageBytes) {
    throw new HttpError(
      413,
      'El archivo supera el tamaño permitido',
      'Payload Too Large',
    );
  }

  const fileId = randomUUID();

  files.set(fileId, {
    type: file.type,
    content: Buffer.from(await file.arrayBuffer()),
  });

  product.images ??= [];

  const image = {
    id: nextImageId++,
    productId: product.id,
    fileId,
    displayOrder: product.images.length + 1,
    isPrimary: product.images.length === 0,
  };

  product.images.push(image);

  return image;
}

function productImage(product, rawImageId) {
  const imageId = positiveId(rawImageId, 'imageId');
  const image = product.images?.find((item) => item.id === imageId);

  if (!image) {
    throw new HttpError(404, 'Imagen no encontrada', 'Not Found');
  }

  return image;
}

async function producerRoute(req, path, url) {
  const match = path.match(
    /^\/producers\/([^/]+)\/products(?:\/([^/]+)(?:\/images(?:\/([^/]+)(\/primary)?)?)?)?$/,
  );

  if (!match) {
    return null;
  }

  const [, rawProducerId, rawProductId, rawImageId, primary] = match;
  const producerId = positiveId(rawProducerId, 'producerId');

  authorizeProducer(req, producerId);
  const imagesPath = path.includes('/images');

  if (!rawProductId) {
    if (req.method === 'POST') {
      return [201, await createManagedProduct(req, producerId)];
    }

    return null;
  }

  if (rawProductId === 'manage' && req.method === 'GET') {
    const result = paginate(
      db.products.filter((item) => item.producerId === producerId),
      url.searchParams,
      productSortFields,
    );
    return [
      200,
      {
        ...result,
        content: result.content.map((item) => ({
          ...productSummary(item),
          isActive: item.isActive !== false,
        })),
      },
    ];
  }

  const product = ownedProduct(producerId, rawProductId);

  if (!imagesPath) {
    if (req.method === 'GET') {
      return [200, managedProduct(product)];
    }

    if (req.method === 'PATCH') {
      return [200, await updateManagedProduct(req, product)];
    }

    return null;
  }

  if (!rawImageId && req.method === 'POST') {
    return [201, await uploadProductImage(req, product)];
  }

  if (!rawImageId) {
    return null;
  }

  const image = productImage(product, rawImageId);

  if (primary && req.method === 'PATCH') {
    for (const item of product.images) item.isPrimary = item === image;

    product.primaryImageFileId = image.fileId;

    return [200, image];
  }

  if (!primary && req.method === 'DELETE') {
    product.images = product.images.filter((item) => item !== image);

    files.delete(image.fileId);

    if (image.isPrimary && product.images[0]) {
      product.images[0].isPrimary = true;
    }

    product.primaryImageFileId =
      product.images.find((item) => item.isPrimary)?.fileId ?? null;

    return [204, null];
  }

  return null;
}

function sessionCookie(req) {
  return req.headers.cookie
    ?.split('; ')
    .find((part) => part.startsWith('access_token='))
    ?.slice('access_token='.length);
}

async function route(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (req.method === 'GET' && path === '/products') {
    return [200, listProducts(url.searchParams)];
  }

  const detail = path.match(/^\/products\/(\d+)(\/green-footprint)?$/);
  if (req.method === 'GET' && detail) {
    const product = db.products.find(
      (item) => item.id === Number(detail[1]) && item.isActive !== false,
    );
    if (!product) {
      throw new HttpError(404, 'Producto no encontrado');
    }

    if (detail[2]) {
      return [
        200,
        {
          productId: product.id,
          sustainabilityAttributes: (product.attributes ?? []).map((name) => ({
            name,
          })),
        },
      ];
    }

    return [
      200,
      {
        ...productSummary(product),
        description: product.description,
        details: product.details,
        imageFileIds: product.images?.map((image) => image.fileId) ?? [],
      },
    ];
  }

  if (req.method === 'GET' && path === '/categories') {
    return [200, paginate(db.categories, url.searchParams, categorySortFields)];
  }

  const category = path.match(/^\/categories\/([^/]+)$/);

  if (req.method === 'GET' && category) {
    return [200, findCategory(decodeURIComponent(category[1]))];
  }

  if (req.method === 'POST' && path === '/auth/login/web') {
    return [200, await login(req, res)];
  }
  if (req.method === 'POST' && path === '/auth/logout') {
    sessions.delete(sessionCookie(req));
    res.setHeader(
      'Set-Cookie',
      'access_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax',
    );
    return [200, {}];
  }

  // FileResponseDto: la URL pública es relativa al backend (/public/...).
  const file = path.match(/^\/files\/([^/]+)$/);

  if (req.method === 'GET' && file && files.has(file[1])) {
    return [
      200,
      {
        id: file[1],
        url: `/public/productos/${file[1]}`,
        mimeType: files.get(file[1]).type,
      },
    ];
  }

  const publicFile = path.match(/^\/public\/productos\/([^/]+)$/);

  if (req.method === 'GET' && publicFile && files.has(publicFile[1])) {
    return [200, files.get(publicFile[1])];
  }

  const producer = await producerRoute(req, path, url);

  if (producer) {
    return producer;
  }

  throw new HttpError(404, `Cannot ${req.method} ${url.pathname}`, 'Not Found');
}

// Inicia la API; si el puerto ya está ocupado (p. ej. por `npm run api`) reutiliza esa instancia.
export function startApi(port = Number(process.env.API_PORT ?? 3100)) {
  const server = createServer(async (req, res) => {
    // El backend real habilita CORS (app.enableCors()).
    res.setHeader('Access-Control-Allow-Origin', '*');

    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization',
    );

    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET,HEAD,PUT,PATCH,POST,DELETE',
    );

    if (req.method === 'OPTIONS') {
      return void res.writeHead(204).end();
    }

    try {
      const [status, body] = await route(req, res);

      if (status === 204) {
        return void res.writeHead(204).end();
      }

      if (Buffer.isBuffer(body?.content)) {
        res.writeHead(status, { 'Content-Type': body.type });

        return void res.end(body.content);
      }

      send(res, status, body);
    } catch (error) {
      if (error instanceof HttpError) {
        return send(res, error.body.statusCode, error.body);
      }

      console.error(error);

      send(res, 500, { statusCode: 500, message: 'Internal server error' });
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', (error) => {
      if (error.code !== 'EADDRINUSE') {
        return reject(error);
      }

      console.log(`API simulada ya activa en http://localhost:${port}`);

      resolve(null);
    });

    server.listen(port, () => {
      console.log(`API simulada en http://localhost:${port}`);
      console.log(
        'GET  /products?page=0&size=12&categoryId=6&sortBy=finalPrice&sortDirection=ASC',
      );
      console.log('GET  /categories?page=0&size=8');
      console.log('POST /auth/login/web { email, password }');

      resolve(server);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startApi();
}
