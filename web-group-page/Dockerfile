# syntax=docker/dockerfile:1

FROM caddy:2.9-alpine

WORKDIR /srv

ENV SITE_ROOT=/srv

COPY Caddyfile /etc/caddy/Caddyfile
COPY . .

EXPOSE 8081

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8081/ || exit 1
