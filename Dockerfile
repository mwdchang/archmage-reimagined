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
COPY packages/server ./packages/server
COPY packages/engine ./packages/engine
COPY packages/data-adapter ./packages/data-adapter
COPY packages/data ./packages/data
COPY packages/shared ./packages/shared

# Expect images-ui to be provided via volume mount
RUN rm -f packages/client/public/images/ui
RUN yarn workspace client build-only

# Bundle the server and its runtime dependencies. PGlite stays external because
# it loads its wasm/data files relative to its own package.
RUN yarn workspace server build


FROM node:24-alpine AS runner

WORKDIR /app

# Keep the client dist path stable so the documented images/ui volume mount
# (/app/packages/client/dist/images/ui) keeps working.
COPY --from=builder --chown=node:node /app/packages/server/dist/server.mjs ./server.mjs
COPY --from=builder --chown=node:node /app/packages/client/dist ./packages/client/dist
COPY --from=builder --chown=node:node /app/node_modules/@electric-sql/pglite ./node_modules/@electric-sql/pglite

# Remove build tooling the runtime never uses, and prepare the writable data dir.
RUN rm -rf \
      /usr/local/lib/node_modules/npm \
      /usr/local/lib/node_modules/corepack \
      /opt/yarn-v1.22.22 \
      /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/corepack \
  && mkdir -p /data /app/packages/client/dist/images/ui \
  && chown node:node /data /app/packages/client/dist/images/ui

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_DIR=/data/archmage-db
ENV CLIENT_DIST_DIR=/app/packages/client/dist

USER node
VOLUME ["/data"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/server-clock').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.mjs"]
