FROM node:24-slim AS builder

WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml tsconfig.json ./
COPY packages/client/package.json ./packages/client/package.json
COPY packages/server/package.json ./packages/server/package.json
COPY packages/engine/package.json ./packages/engine/package.json
COPY packages/data-adapter/package.json ./packages/data-adapter/package.json
COPY packages/data/package.json ./packages/data/package.json
COPY packages/shared/package.json ./packages/shared/package.json

RUN yarn install --immutable

COPY packages ./packages
RUN yarn workspace client build-only


FROM node:24-slim AS runner

WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml tsconfig.json ./
COPY packages/client/package.json ./packages/client/package.json
COPY packages/server/package.json ./packages/server/package.json
COPY packages/engine/package.json ./packages/engine/package.json
COPY packages/data-adapter/package.json ./packages/data-adapter/package.json
COPY packages/data/package.json ./packages/data/package.json
COPY packages/shared/package.json ./packages/shared/package.json

RUN yarn workspaces focus server --production

COPY packages/server ./packages/server
COPY packages/engine ./packages/engine
COPY packages/data-adapter ./packages/data-adapter
COPY packages/data ./packages/data
COPY packages/shared ./packages/shared
COPY --from=builder /app/packages/client/dist ./packages/client/dist

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_DIR=/data/archmage-db
ENV CLIENT_DIST_DIR=/app/packages/client/dist

RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 3000

CMD ["yarn", "workspace", "server", "run", "dev"]
