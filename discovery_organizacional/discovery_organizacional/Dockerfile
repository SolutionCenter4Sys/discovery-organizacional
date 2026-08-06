# syntax=docker/dockerfile:1.7
# ----------------------------------------------------------------------------
# Multi-stage build para Next.js 16 (output: "standalone").
#
# Imagem base: node:20-bookworm-slim (Debian).
# Migramos de alpine para Debian porque o host atual (Easypanel) vinha falhando
# com `exec: "/bin/sh": no such file or directory` mesmo em layers `CACHED` —
# sintoma típico de cache de overlay corrompido para a tag `node:20-alpine`
# nesse engine. Debian-slim também elimina a dependência de `libc6-compat`
# (glibc nativo), o que evita problemas com pacotes que carregam binários
# nativos (pdf-parse, sharp, drivers do pg etc.).
# ----------------------------------------------------------------------------

FROM node:20-bookworm-slim AS builder
# Bust de cache do builder: mesmo sintoma do runner (runc /bin/sh ausente entre RUNs).
ARG BUILDER_CACHE_BUST=20260731prd
RUN test -x /bin/sh \
  && test -x /usr/bin/sh \
  && echo "builder-base-ok ${BUILDER_CACHE_BUST}"
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Flag client embutida no build (fallback). Runtime usa /api/tokens/status.
ARG NEXT_PUBLIC_TOKENS_MODULE_ENABLED=false
ENV NEXT_PUBLIC_TOKENS_MODULE_ENABLED=$NEXT_PUBLIC_TOKENS_MODULE_ENABLED
# Um único RUN reduz starts do runc (host Easypanel corrompe overlay entre layers).
# Turbopack exige bindings nativos SWC; em Docker/Easypanel só WASM carrega → Webpack.
RUN npm run test:regression \
  && npm run lint \
  && npm run build

FROM node:20-bookworm-slim AS runner
# Bust de cache do stage runner: o host Easypanel já corrompeu layers CACHED
# (faltando /bin/sh e/ou /etc/passwd). Mudar este ARG força rebuild limpo.
ARG RUNNER_CACHE_BUST=20260731prd
# Valida integridade do overlay: host Easypanel já corrompeu /bin → usr/bin
RUN test -x /bin/sh \
  && test -x /usr/bin/sh \
  && test -x /bin/sleep \
  && test -x /usr/bin/sleep \
  && grep -q '^root:' /etc/passwd \
  && echo "runner-base-ok ${RUNNER_CACHE_BUST}"
COPY requirements-pdf.txt /tmp/requirements-pdf.txt
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-pip \
  && pip3 install --break-system-packages -r /tmp/requirements-pdf.txt \
  && apt-get purge -y python3-pip \
  && apt-get autoremove -y \
  && rm -rf /var/lib/apt/lists/* /tmp/requirements-pdf.txt
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/db/migrations ./db/migrations
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
# sharp e @img/* (libvips) não entram no file trace do standalone — necessários para import visual
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@img ./node_modules/@img
# pdf-to-img → pdfjs-dist usa @napi-rs/canvas para rasterizar PDFs em Node
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@napi-rs ./node_modules/@napi-rs
# pdf-to-img resolve pdfjs-dist/package.json em runtime (cmaps, standard_fonts)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pdf-to-img ./node_modules/pdf-to-img
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pdfjs-dist ./node_modules/pdfjs-dist
# --chmod evita RUN chmod (runc no Easypanel às vezes falha com "/bin/sh: no such file")
COPY --chmod=755 scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
EXPOSE 3000
# Probe sem shell — mesma razão do ENTRYPOINT abaixo.
HEALTHCHECK --interval=30s --timeout=10s --start-period=120s --retries=3 \
  CMD ["node", "scripts/healthcheck.mjs"]
# Sem shell no ENTRYPOINT: o host Easypanel tem corrompido /bin e /usr/bin no
# rootfs exportado (build passa em test -x /usr/bin/sh; runc falha no start).
# node vem de /usr/local/bin (layer oficial), fora do overlay quebrado.
ENTRYPOINT ["node", "scripts/docker-boot.mjs"]
