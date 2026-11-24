# Production image of the Nuxt front end (see remon-back/deploy for the
# whole stack). Every page renders in the browser (routeRules ssr:false),
# so the server only serves the built app — it never calls the API itself.
#
# NUXT_PUBLIC_API_BASE_URL (runtime) — the API origin the browser calls,
# e.g. https://example.uz when Caddy serves /api on the same domain.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: postinstall (nuxt prepare) needs the whole project;
# nuxt build below prepares it anyway.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", ".output/server/index.mjs"]
