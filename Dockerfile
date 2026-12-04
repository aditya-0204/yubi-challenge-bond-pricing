FROM node:22.15.0-bookworm-slim AS build

WORKDIR /app
COPY docker-build/package.json ./package.json
COPY docker-build/package-lock.json ./package-lock.json
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22.15.0-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/server/server/main.js"]
