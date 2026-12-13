# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS base

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build

WORKDIR /app

COPY restaurant-rest-spa/package.json restaurant-rest-spa/package-lock.json ./
COPY restaurant-rest-spa/prisma.config.cjs ./
COPY restaurant-rest-spa/prisma ./prisma
RUN npm ci
RUN npm run db:generate

COPY restaurant-rest-spa/client ./client
COPY restaurant-rest-spa/server ./server
COPY shared /shared
RUN npm run build

FROM build AS migrate

USER node
CMD ["npm", "run", "db:deploy"]

FROM base AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
RUN npm prune --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=build /app/server ./server
COPY --from=build /app/client/dist ./client/dist
COPY --from=build /shared /shared

USER node

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "server/src/server.js"]
