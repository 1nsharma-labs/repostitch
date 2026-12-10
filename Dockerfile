# syntax=docker/dockerfile:1.7

# ─────────────────────────────────────────────────────────────────────────────
# Stage 1 — build the static app
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

# Install dependencies from the lockfile only, for reproducible builds.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy source and build (runs tsc -b + vite build).
COPY . .
RUN npm run build

# ─────────────────────────────────────────────────────────────────────────────
# Stage 2 — serve with nginx (COOP/COEP + SPA fallback baked in)
# ─────────────────────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

LABEL org.opencontainers.image.title="RepoStitch" \
      org.opencontainers.image.description="Stitch open-source repos into one live frontend" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.source="https://github.com/repostitch/repostitch"

# Replace the default server block with the hardened SPA config.
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
