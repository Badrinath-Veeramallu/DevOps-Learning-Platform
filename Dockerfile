# ==============================================================================
# Stage 1: Build React + Vite Frontend (web/dist)
# ==============================================================================
FROM node:26-bookworm-slim AS frontend-builder

WORKDIR /build/web

COPY web/package*.json ./
RUN npm ci

COPY web/ ./

ARG VITE_API_URL=https://api.learnops.co.in/api
ARG VITE_GOOGLE_CLIENT_ID=
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}

RUN npm run build

# ==============================================================================
# Stage 2: Production Node.js + Express Backend + Static Frontend
# ==============================================================================
FROM node:26-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node server/src ./src
COPY --chown=node:node --from=frontend-builder /build/web/dist ./public
RUN chown node:node /app/package*.json

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/api/health/ready').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]
