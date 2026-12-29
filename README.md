# Buen Origen

Frontend de una tienda de productos sustentables de productores locales. El proyecto incluye un catálogo por categorías, fichas de producto, búsqueda, favoritos, carrito y un flujo de compra de demostración.

## Inicio rápido

Necesitas **Node.js 22.12 o posterior** y **npm**.

```sh
git clone https://github.com/bootcamp-uchile-2026/grupo-2-frontend.git
cd grupo-2-frontend
npm ci
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173) o la dirección que indique Vite. El comando también inicia la API simulada en el puerto `3100`. No necesitas levantarla por separado ni instalar una base de datos.

## Catálogo y API

El catálogo consulta `GET /products` en el backend compartido. Envía `categoryId` cuando eliges una categoría y usa la paginación y el orden del servidor. Las fichas abiertas desde el catálogo buscan el producto en ese mismo listado y seleccionan el registro por ID. El inicio y el buscador usan datos locales. [Swagger del backend](https://159.112.150.143.sslip.io/api#/Products/ProductsController_findAll)

Las tarjetas del catálogo y las fichas abiertas desde él muestran fotos locales por producto. Cuando no hay una foto asignada, se elige una referencia de la misma categoría y se marca como ilustrativa. El registro de fotografías de referencia está en [scripts/product-photo-sources.json](scripts/product-photo-sources.json).

| Variable                | Valor por defecto | Uso                                                                                                                                  |
| ----------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_PRODUCTS_API_URL` | `/api`            | URL base de `GET /products`. Si se define `VITE_API_URL`, hereda ese valor salvo que se configure una URL específica para productos. |
| `VITE_API_URL`          | `/api`            | URL base del cliente de API. Vite y Nginx quitan /api y reenvían al backend HTTPS.                                                   |
| `API_PORT`              | `3100`            | Puerto de la API simulada y destino del proxy de desarrollo.                                                                         |

El cliente REST está en [src/api/client.ts](src/api/client.ts). El formulario crea clientes con `POST /customers` y luego solicita el JWT con `POST /auth/login`. En desarrollo, `API_UPSTREAM` permite configurar el destino de estas solicitudes y de `GET /customers/{id}`.

Para usar el catálogo simulado cuando el backend compartido no esté disponible, crea un archivo `.env.local` con esta línea y ejecuta `MOCK_API=true npm run dev`.

```dotenv
VITE_PRODUCTS_API_URL=/mock-api
```

## Administración

El login de una cuenta ADMIN abre `/admin`. Vite, Nginx y Netlify reenvían `/api/*` a `https://159.112.150.143.sslip.io/*`. El sufijo remoto `/api` corresponde a Swagger. Para desplegar, reconstruye la imagen y revisa que ninguna variable de entorno conserve el destino anterior.

El panel consulta productores activos e inactivos, estadísticas mensuales, pedidos y catálogo. La categoría se deduce de los productos publicados. El estado listo para despacho requiere que todos los artículos estén preparados. La suspensión de perfiles es reversible. El servidor debe autorizar cada operación mediante JWT.

## Portal de productores

Las pantallas **Nuevo Producto** (`/productores/productos/nuevo`) y **Editar producto** (`/productores/productos/{id}/editar`) usan la API de productores del backend ([Swagger](https://159.112.150.143.sslip.io/api)). Llaman a `POST` y `PATCH /producers/{producerId}/products`, y a `POST`, `PATCH .../primary` y `DELETE` en `/producers/{producerId}/products/{productId}/images`. Usan la misma URL base que el catálogo (`VITE_PRODUCTS_API_URL`) y envían el JWT de `POST /auth/login`. El portal requiere una cuenta con rol `PRODUCER`. Con otra cuenta, o sin sesión, pide ingresar y vuelve a la pantalla al terminar. El cliente está en [src/api/producer.ts](src/api/producer.ts).

El formulario aplica las reglas del backend:

- Un borrador necesita nombre (hasta 200 caracteres), categoría, descripción y un precio de al menos $1. Para publicar también se necesitan una unidad de stock, una descripción de al menos 20 caracteres y la imagen principal.
- El descuento se guarda como oferta (`offerPrice`, `offerStartAt` y `offerEndAt`). Una oferta nueva dura un año. Si la oferta vigente no cambia, se conserva su periodo.
- Materiales, talla y color se envían solo en las categorías que los admiten. Por ejemplo, Limpieza del hogar usa `composition` y Aromas y bienestar no admite ninguno.
- Las etiquetas sustentables usan los identificadores del backend (1 a 7), que no ofrece un endpoint para listarlas.
- Las imágenes deben ser JPG o PNG, de hasta 5 MB, con un máximo de tres por producto. En un producto nuevo se suben al guardarlo por primera vez. En la edición se suben al confirmar el modal.

El portal usa el mismo origen que el login (`VITE_API_URL`, por defecto `/api`). Las rutas antiguas bajo `/productor` redirigen a `/productores`. El inventario se recupera de `GET /producers/{producerId}/products/manage` en cada visita, con todas sus páginas. Los errores permiten reintentar y no se interpretan como una tienda vacía. Los borradores se guardan con `isActive: false`. El contrato permite despublicar y eliminar imágenes, pero no archivar ni eliminar productos.

Inicio consulta `/statistics`, Mi perfil usa `GET` y `PATCH` en `/profile` y Ventas consulta `/orders` y el detalle de cada pedido. Con el pedido en preparación se puede confirmar cada línea mediante `PATCH /orders/{orderId}/items/{itemId}/prepare`. Estas rutas llevan el prefijo `/producers/{producerId}`. Marketing queda pendiente de un contrato de backend.

## JSON Server para pruebas manuales

El repositorio incluye un conjunto de datos de ejemplo con productos y categorías en [server/db.json-server.json](server/db.json-server.json). Puedes levantarlo por separado para probar consultas HTTP. El frontend no consume este servidor.

```sh
npm run api:json-server
```

En otra terminal:

```sh
curl 'http://127.0.0.1:3101/products?categoryId=4'
```

## Cuenta de demostración

Puedes probar el acceso con `maria@buenorigen.test` y la contraseña `CustomerTest2026!`. Con la configuración de desarrollo, el inicio de sesión usa `POST /api/auth/login` de la API simulada. La recuperación usa el código de prueba `123456`.

El registro, los perfiles, el carrito, los pedidos y los Puntos Verdes de demostración se gestionan en el navegador. El cobro, el seguimiento de pedidos y el acceso con proveedores sociales se simulan.

## Tecnologías

| Tecnología                          | Uso en el proyecto                                         |
| ----------------------------------- | ---------------------------------------------------------- |
| React 19 y TypeScript               | Componentes, pantallas y tipos del frontend                |
| Vite                                | Servidor de desarrollo, proxy local y compilación          |
| React Router                        | Navegación entre catálogo, fichas, carrito y cuenta        |
| Zustand                             | Estado del carrito y los favoritos                         |
| Zod                                 | Validación de formularios de compra                        |
| CSS y Fontsource                    | Estilos, diseño adaptable y tipografía Poppins             |
| Fetch y Node.js                     | Cliente HTTP y servidor de la API simulada                 |
| Node Test Runner, Oxlint y Prettier | Pruebas, lint y formateo mediante los scripts del proyecto |

## Comandos

| Comando                | Qué hace                                                      |
| ---------------------- | ------------------------------------------------------------- |
| `npm run dev`          | Inicia Vite y la API simulada                                 |
| `npm run api`          | Inicia solo la API simulada                                   |
| `npm run build`        | Comprueba TypeScript y genera la compilación en `dist/`       |
| `npm run preview`      | Sirve localmente la última compilación de `dist/`             |
| `npm test`             | Ejecuta pruebas de interfaz, reglas de negocio y API simulada |
| `npm run lint`         | Ejecuta Oxlint                                                |
| `npm run format`       | Aplica el formato del proyecto                                |
| `npm run format:check` | Comprueba el formato                                          |

Después de editar código, ejecuta `npm run format` y `npm run format:check`. Las reglas de formato están en [AGENTS.md](AGENTS.md).

## Estructura

| Ruta              | Contenido                                   |
| ----------------- | ------------------------------------------- |
| `src/pages/`      | Pantallas y flujos principales              |
| `src/components/` | Componentes compartidos                     |
| `src/api/`        | Cliente HTTP y tipos de la API              |
| `src/data/`       | Categorías, catálogo local e imágenes       |
| `src/store/`      | Carrito, favoritos, cuentas y pedidos       |
| `server/`         | API simulada y datos de prueba              |
| `public/img/`     | Imágenes locales                            |
| `scripts/`        | Pruebas, formato y utilidades para imágenes |

## Publicación

Publica el contenido de `dist/`. En Netlify, `public/_redirects` configura el proxy de `/api` al backend compartido y sirve `index.html` para las rutas de React Router, como `/productos/aromas-y-bienestar`. Si configuras las variables `VITE_PRODUCTS_API_URL` o `VITE_API_URL` en Netlify, usa `/api` para pasar por el proxy. En otro hosting, configura un proxy equivalente o proporciona una URL HTTPS para la API antes de compilar.

## Despliegue de Buen Origen en Google Cloud

El sitio publicado está en [www.buen-origen.cl](https://www.buen-origen.cl/). Tomamos del ejemplo del profesor el flujo de publicar una imagen en Docker Hub y descargarla desde una VM. En Buen Origen, **NGINX** sirve el frontend y reenvía `/api/` al backend. **Caddy** recibe el tráfico público, gestiona HTTPS y redirige `buen-origen.cl` hacia `www.buen-origen.cl`.

### Dominio y red

- En **Google Cloud**, reservamos la IP externa `104.197.92.64` como estática y la asociamos a la VM Debian 12 (`x86_64`). La VM recibe tráfico web en los puertos TCP `80` y `443`.
- En **Cloud DNS**, creamos la zona pública `buen-origen.cl.` y agregamos estos registros con TTL de 300 segundos.

  | Nombre                | Tipo    | Valor             |
  | --------------------- | ------- | ----------------- |
  | `buen-origen.cl.`     | `A`     | `104.197.92.64`   |
  | `www.buen-origen.cl.` | `CNAME` | `buen-origen.cl.` |

- En **NIC Chile**, seleccionamos **Servidores DNS** y agregamos los cuatro servidores asignados por Cloud DNS, sin el punto final.

  ```text
  ns-cloud-d1.googledomains.com
  ns-cloud-d2.googledomains.com
  ns-cloud-d3.googledomains.com
  ns-cloud-d4.googledomains.com
  ```

### Mac — construir y publicar una imagen

Abre Docker Desktop y, desde la raíz del proyecto, inicia sesión en Docker Hub y ejecuta estos comandos. La opción `linux/amd64` genera una imagen compatible con la VM desde un Mac Apple Silicon. La primera publicación usó `v1`. Para una nueva versión, cambia la etiqueta en ambos comandos.

```bash
docker login
docker build --platform linux/amd64 -t cortizmardones/buen-origen-frontend:v1 .
docker push cortizmardones/buen-origen-frontend:v1
```

El [Dockerfile](Dockerfile) compila React y TypeScript y copia el resultado a una imagen de NGINX. El `digest: sha256:…` al final del `push` identifica la imagen publicada.

### VM — ejecutar la imagen publicada

En la VM instalamos Docker Engine y el plugin de Compose mediante el repositorio APT oficial. Verifica la instalación con `sudo docker version` y `sudo docker compose version`. [Instalar Docker en Debian](https://docs.docker.com/engine/install/debian/)

La VM usa dos archivos en `~/buen-origen`. El [compose.yaml del repositorio](compose.yaml) tiene `build: .` para construir desde el código. El Compose de la VM usa `image:` para descargar el frontend ya compilado.

**`~/buen-origen/compose.yaml` en la VM**

```yaml
services:
  web:
    image: cortizmardones/buen-origen-frontend:v1
    restart: unless-stopped

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    depends_on:
      web:
        condition: service_healthy
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data

volumes:
  caddy_data:
```

**`~/buen-origen/Caddyfile` en la VM**

```caddyfile
buen-origen.cl {
    redir https://www.buen-origen.cl{uri} permanent
}

www.buen-origen.cl {
    reverse_proxy web:8080
}
```

Con ambos archivos en la VM, ejecuta:

```bash
cd ~/buen-origen
sudo docker compose config --quiet
sudo docker compose pull
sudo docker compose up -d
sudo docker compose ps
```

En la salida, `web` debe aparecer como `healthy` y `caddy` como `Up`. Caddy guarda los certificados en el volumen `caddy_data`. Conserva ese volumen durante las actualizaciones. El HTTPS público llega hasta Caddy. NGINX conecta con el backend configurado en `API_UPSTREAM`, cuyo valor actual usa HTTP. [HTTPS automático de Caddy](https://caddyserver.com/docs/automatic-https)

### Actualizar o volver a una versión anterior

Publica una etiqueta nueva, por ejemplo `v2`, desde el Mac. En la VM, cambia la etiqueta de `image:` del servicio `web` y ejecuta:

```bash
cd ~/buen-origen
sudo docker compose pull web && sudo docker compose up -d web
sudo docker compose ps
```

Para volver a la versión anterior, restaura su etiqueta en el archivo y repite los comandos. El contenedor utiliza la versión indicada en Compose.

### Comprobar el sitio

Desde el Mac, verifica que el dominio apunta a la VM, que HTTPS responde y que la API del catálogo funciona.

```bash
dig +short www.buen-origen.cl A
curl -I https://buen-origen.cl/
curl -I https://www.buen-origen.cl/
curl -fsS 'https://www.buen-origen.cl/api/products?page=0&size=1'
```

En la puesta en marcha verificamos `104.197.92.64` en DNS, `301` para la redirección del dominio raíz y `200` para el sitio y la API. Si hay un problema, revisa los registros desde `~/buen-origen` en la VM.

```bash
sudo docker compose logs --tail=80 caddy
sudo docker compose logs --tail=80 web
```

## Licencia

Código bajo [licencia MIT](LICENSE).
