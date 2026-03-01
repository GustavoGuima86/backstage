# =============================================================================
# Backstage Docker Image (Backend + Frontend)
# =============================================================================
# The frontend is bundled into the backend via @backstage/plugin-app-backend.
# Everything is served from a single container on port 7007.
#
# Build from the repo root:
#   docker build -f packages/backend/Dockerfile -t backstage .
#
# No pre-build step required — everything compiles inside Docker.

# ---- Stage 1: Install ALL dependencies and build from source ----
FROM node:22-bookworm-slim AS build

ENV PYTHON=/usr/bin/python3

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && \
    apt-get install -y --no-install-recommends python3 g++ build-essential libsqlite3-dev && \
    rm -rf /var/lib/apt/lists/*

USER node
WORKDIR /app

# Copy yarn config and lock file first (cache-friendly layer)
COPY --chown=node:node .yarn ./.yarn
COPY --chown=node:node .yarnrc.yml ./
COPY --chown=node:node backstage.json ./

# Copy only package manifests for dependency installation (better caching)
COPY --chown=node:node package.json yarn.lock ./
COPY --chown=node:node packages/app/package.json ./packages/app/package.json
COPY --chown=node:node packages/backend/package.json ./packages/backend/package.json

# Install all dependencies (including devDependencies needed for building)
RUN --mount=type=cache,target=/home/node/.cache/yarn,sharing=locked,uid=1000,gid=1000 \
    yarn install --immutable

# Copy source code
COPY --chown=node:node tsconfig.json ./
COPY --chown=node:node packages/app/ ./packages/app/
COPY --chown=node:node packages/backend/ ./packages/backend/

# Type-check and build the backend (which also bundles the frontend)
RUN yarn tsc && yarn build:backend

# ---- Stage 2: Production dependencies only ----
FROM node:22-bookworm-slim AS deps

ENV PYTHON=/usr/bin/python3

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && \
    apt-get install -y --no-install-recommends python3 g++ build-essential libsqlite3-dev && \
    rm -rf /var/lib/apt/lists/*

USER node
WORKDIR /app

# Copy yarn config
COPY --chown=node:node .yarn ./.yarn
COPY --chown=node:node .yarnrc.yml ./
COPY --chown=node:node backstage.json ./

# Extract the skeleton from the build output (contains only package.json files)
COPY --from=build --chown=node:node /app/packages/backend/dist/skeleton.tar.gz ./
RUN tar xzf skeleton.tar.gz && rm skeleton.tar.gz
COPY --chown=node:node yarn.lock package.json ./

# Install production dependencies only
ENV NODE_ENV=production
RUN --mount=type=cache,target=/home/node/.cache/yarn,sharing=locked,uid=1000,gid=1000 \
    yarn workspaces focus --all --production && rm -rf "$(yarn cache clean)"

# ---- Stage 3: Final slim production image ----
FROM node:22-bookworm-slim

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && \
    apt-get install -y --no-install-recommends libsqlite3-dev python3 && \
    rm -rf /var/lib/apt/lists/*

ENV NODE_OPTIONS="--no-node-snapshot"
ENV NODE_ENV=production
# Which app-config overlay to load on top of app-config.yaml.
#   docker-compose:  app-config.docker.yaml        (set by docker-compose CMD override)
#   Kubernetes:      app-config.infrastructure.yaml (set by Helm chart env var)
#   CI/Production:   app-config.production.yaml     (default)
ENV BACKSTAGE_CONFIG_OVERLAY=app-config.production.yaml

USER node
WORKDIR /app

# Copy production node_modules from deps stage
COPY --from=deps --chown=node:node /app ./

# Copy the backend bundle from build stage
COPY --from=build --chown=node:node /app/packages/backend/dist/bundle.tar.gz ./
RUN tar xzf bundle.tar.gz && rm bundle.tar.gz

# Copy catalog data, templates, and config files
COPY --chown=node:node examples ./examples
COPY --chown=node:node app-config*.yaml ./

EXPOSE 7007

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "const http = require('http'); const req = http.request({hostname: 'localhost', port: 7007, path: '/healthcheck', method: 'GET', timeout: 5000}, (res) => { process.exit(res.statusCode === 200 ? 0 : 1); }); req.on('error', () => process.exit(1)); req.end();"

# Default: production mode. Override BACKSTAGE_CONFIG_OVERLAY env var to switch config:
#   docker-compose sets CMD to use app-config.docker.yaml
#   Helm chart sets BACKSTAGE_CONFIG_OVERLAY=app-config.infrastructure.yaml
CMD ["sh", "-c", "exec node packages/backend --config app-config.yaml --config ${BACKSTAGE_CONFIG_OVERLAY}"]
