# CHRIST COMMERCE — production image (Next.js storefront, self-contained).
# The database runs beside it via docker-compose.yml (same server, no external DB).
FROM node:22-alpine AS base
WORKDIR /srv/app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 3000
ENTRYPOINT ["sh", "/srv/app/docker-entrypoint.sh"]
