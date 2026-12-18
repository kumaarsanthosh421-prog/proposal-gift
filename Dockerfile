# Multi-stage production Dockerfile for Love Proposal Full-Stack App
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_BACKEND_MODE=server
ARG VITE_PASSCODE=
ENV VITE_BACKEND_MODE=$VITE_BACKEND_MODE
ENV VITE_PASSCODE=$VITE_PASSCODE
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0

COPY package.json ./
COPY server ./server
COPY --from=builder /app/dist ./dist

RUN mkdir -p /app/server/data/uploads && chown -R node:node /app
USER node

EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health >/dev/null || exit 1

CMD ["node", "server/index.mjs"]
