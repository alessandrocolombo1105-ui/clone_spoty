# syntax=docker/dockerfile:1

# ---------- 1) Build dell'app Angular ----------
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build -- --configuration production

# ---------- 2) Servizio con nginx ----------
FROM nginx:1.29-alpine

# Indirizzo del backend dentro la rete Docker (sovrascrivibile da docker-compose).
ENV BACKEND_URL=http://backend:3000

# L'immagine ufficiale di nginx sostituisce ${BACKEND_URL} nei template all'avvio.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/clone-spoty-frontend/browser /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1/ || exit 1
