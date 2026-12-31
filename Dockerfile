# syntax=docker/dockerfile:1

# Compila React y TypeScript con Node.js 24 sobre Debian.
FROM node:24-bookworm-slim AS build

# Trabaja en un directorio dedicado dentro de la imagen.
WORKDIR /app

# Copia primero el manifiesto y el lockfile para reutilizar la capa de dependencias.
COPY package.json package-lock.json ./

# Instala las versiones del lockfile, incluidas las herramientas de compilación.
# La caché de npm se conserva entre builds de BuildKit y queda fuera de la imagen.
RUN --mount=type=cache,target=/root/.npm npm ci --include=dev

# Copia el código y la configuración que utiliza Vite. Vite importa server/ en desarrollo.
COPY index.html tsconfig*.json vite.config.ts ./
COPY src/ ./src/
COPY public/ ./public/
COPY server/index.mjs server/index.d.mts ./server/

# Genera los archivos estáticos en dist/.
ARG VITE_GOOGLE_CLIENT_ID
RUN npm run build

# Sirve el resultado con NGINX sin privilegios. La imagen final solo recibe el build.
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

# Conserva el backend compartido configurado en Netlify y permite cambiarlo al arrancar.
# Indica solo el origen, por ejemplo http://backend:3004, sin barra final.
# Limita la sustitución de la plantilla a API_UPSTREAM para preservar variables de NGINX.
ENV API_UPSTREAM=https://159.112.150.143.sslip.io NGINX_ENVSUBST_FILTER=^API_UPSTREAM$

# El entrypoint de la imagen genera conf.d/default.conf a partir de esta plantilla.
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template

# Publica el contenido compilado en el directorio servido por NGINX.
COPY --from=build /app/dist/ /usr/share/nginx/html/

# Documenta el puerto HTTP interno del contenedor.
EXPOSE 8080

# Comprueba que NGINX responde y puede entregar la página principal.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

# Hereda el entrypoint y el comando de la imagen para ejecutar NGINX en primer plano.
