FROM node:24-alpine AS base
RUN npm install -g pnpm@11.23.0
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter @docker-hub/web...
COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN pnpm --filter @docker-hub/contracts build \
    && pnpm --filter @docker-hub/web build

FROM nginx:stable-alpine AS runtime
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
