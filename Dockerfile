# syntax=docker/dockerfile:1

# Debian (glibc) rather than Alpine: ONNX Runtime, which runs the embedding
# model, ships prebuilt binaries for glibc only.
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    # The model runs on the CPU. Without this the ONNX Runtime install script
    # downloads several hundred MB of CUDA libraries on Linux.
    ONNXRUNTIME_NODE_INSTALL=skip

# All dependencies, for the build.
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Runtime dependencies only, for the final image. npm installs the native
# binaries of every platform; the ones this image cannot run are removed.
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev \
 && rm -rf node_modules/onnxruntime-node/bin/napi-v*/darwin \
           node_modules/onnxruntime-node/bin/napi-v*/win32 \
           node_modules/@next/swc-linux-*-musl

FROM deps AS build
COPY . .
# The build needs no database: every page that reads one renders at request time.
RUN npm run build && rm -rf .next/cache

FROM base AS runner
ENV NODE_ENV=production \
    PORT=3100 \
    MODEL_CACHE_DIR=/app/.cache/models
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY package.json next.config.ts tsconfig.json ./
# Migrations, content and the scripts that apply them at start.
COPY drizzle ./drizzle
COPY content ./content
COPY scripts ./scripts
COPY src ./src
COPY mcp ./mcp
# The model cache is a volume and Next.js writes its cache next to the build.
RUN mkdir -p .cache/models .next/cache && chown -R node:node .cache .next
USER node
EXPOSE 3100
# The first start downloads the embedding model before it serves anything.
HEALTHCHECK --interval=15s --timeout=5s --start-period=180s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3100)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["sh", "scripts/docker-entrypoint.sh"]
