# Image unique pour n'importe quel hébergeur (VPS, Fly.io, Railway, Koyeb, Docker...)
FROM node:20-bookworm-slim

ENV NODE_ENV=production
ENV PORT=12000
ENV APP_PORT=12001
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl tini \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY . .

RUN mkdir -p /app/data
VOLUME ["/app/data"]

EXPOSE 12000

HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["npm", "start"]
