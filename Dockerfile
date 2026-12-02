# syntax=docker/dockerfile:1

# The client for a self-hosted server (a private server for a group of friends; see the Twin Suns fork's
# long-term-project-docs/twin-suns-fork/HOSTING.md in forceteki). Builds Next's standalone server.
#
# NEXT_PUBLIC_* values are baked into the browser code at build time, so the engine's address is a build argument:
#   docker build --build-arg NEXT_PUBLIC_ROOT_URL=https://api.example.com -t twin-suns-client .
# Server-side settings (NEXTAUTH_SECRET, NEXTAUTH_URL, COOKIE_DOMAIN, INTRASERVICE_SECRET) are read at run time.
ARG NODE_VERSION=22.23.5

FROM node:${NODE_VERSION}-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_ROOT_URL
ARG NEXT_PUBLIC_SELF_HOSTED=true
ENV NEXT_PUBLIC_ROOT_URL=${NEXT_PUBLIC_ROOT_URL} \
    NEXT_PUBLIC_SELF_HOSTED=${NEXT_PUBLIC_SELF_HOSTED} \
    NEXT_PUBLIC_FORCE_ENABLE_ANON_CHAT=true \
    NEXT_PUBLIC_HIDE_LOGIN=HIDE \
    NEXT_OUTPUT=standalone \
    NEXT_SKIP_TYPECHECK=true \
    NEXT_TELEMETRY_DISABLED=1
RUN test -n "$NEXT_PUBLIC_ROOT_URL" || (echo "Set the engine's address: --build-arg NEXT_PUBLIC_ROOT_URL=https://api.<domain>" >&2; exit 1)
RUN npm run build

FROM node:${NODE_VERSION}-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
