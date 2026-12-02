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

COPY packages/client ./packages/client
COPY packages/engine ./packages/engine
COPY packages/data-adapter ./packages/data-adapter
COPY packages/data ./packages/data
COPY packages/shared ./packages/shared

# Expect images-ui to be provided via volume mount
RUN rm -f packages/client/public/images/ui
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

RUN yarn workspaces focus server --production && yarn cache clean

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

RUN mkdir -p /data packages/client/dist/images/ui \
  && chown -R node:node /app /data

USER node
VOLUME ["/data"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/server-clock').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["./node_modules/.bin/tsx", "packages/server/src/server.ts"]
