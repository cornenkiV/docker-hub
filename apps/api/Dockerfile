FROM node:24-alpine AS base
RUN npm install -g pnpm@11.23.0
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter @docker-hub/api...
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @docker-hub/contracts build \
    && pnpm --filter @docker-hub/api build
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @docker-hub/api deploy --legacy --prod --store-dir /pnpm/store /out

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
RUN mkdir -p -m 700 /app/secrets && chown node:node /app/secrets
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
