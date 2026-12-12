# Nexo Server as a Docker image: one container = one Nexo server (chat + LiveKit voice), like the
# Windows download. Built and published by .github/workflows/docker.yml as ghcr.io/campiohe/nexo-server
# (linux/amd64 + linux/arm64). Hosting guide: docs/SERVER.md "Docker".
#
# Build from the repository root:   docker build -f server-cli/Dockerfile -t nexo-server .

# Same Node as the Windows download (server-cli/scripts/node.lock).
ARG NODE_IMAGE=node:24.22.2-trixie-slim

# ---------- build: bundle the server + fetch the pinned LiveKit binary ----------
# Runs on the build machine's own architecture (no emulation): the bundle is plain JavaScript and the
# LiveKit binary is picked by TARGETARCH.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
WORKDIR /src

# Dependencies first (cached until the lock file changes). npm needs every workspace's package.json to
# check the lock file; only server-cli's dependencies are installed (no Electron).
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY server-cli/package.json server-cli/
COPY desktop/package.json desktop/
RUN npm ci --workspace server-cli --ignore-scripts --no-audit --no-fund

COPY shared shared
COPY server server
COPY server-cli server-cli
RUN node server-cli/scripts/bundle.ts

# LiveKit and tini for the target architecture (scripts/livekit.lock, scripts/tini.lock).
ARG TARGETARCH
RUN case "$TARGETARCH" in \
      amd64) target=linux-x64 ;; \
      arm64) target=linux-arm64 ;; \
      *) echo "unsupported architecture: $TARGETARCH" >&2; exit 1 ;; \
    esac \
 && node server-cli/scripts/docker-deps.ts "$target" /out \
 && mkdir /data

# ---------- runtime ----------
# Only COPY steps: no RUN, so building for another architecture needs no emulation.
FROM ${NODE_IMAGE}

COPY --from=build /src/server-cli/dist/nexo-server.cjs /opt/nexo/nexo-server.cjs
COPY --from=build /out/livekit-server /out/livekit-LICENSE.txt /opt/nexo/
# tini as PID 1: forwards docker stop's SIGTERM to the server (which then stops LiveKit cleanly).
COPY --from=build /out/tini /usr/local/bin/tini
COPY --chmod=755 server-cli/docker/docker-entrypoint.sh /opt/nexo/docker-entrypoint.sh
# `docker exec <container> nexo-server status` (and invite, backup, setup, owner, rename-user…).
COPY --chmod=755 server-cli/docker/nexo-server.sh /usr/local/bin/nexo-server
COPY server-cli/docker/healthcheck.mjs /opt/nexo/healthcheck.mjs
COPY LICENSE /opt/nexo/LICENSE.txt
# The data folder, owned by the user the server runs as (a new named volume copies this ownership).
COPY --from=build --chown=node:node /data /data

ENV NEXO_CONTAINER=1 \
    DATA_DIR=/data \
    NEXO_LIVEKIT_BIN=/opt/nexo/livekit-server \
    NEXO_ASCII=1

# Everything the server keeps: config.json, nexo.db, attachments/, avatars/, logs/, backups/.
VOLUME /data
# Nexo server (TCP), LiveKit signaling (TCP), ICE/TCP fallback (TCP), media (UDP). Run with
# --network host (docs/SERVER.md "Docker"), so these are opened on the host directly.
EXPOSE 3001/tcp 7880/tcp 7881/tcp 7882/udp

USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD ["node", "/opt/nexo/healthcheck.mjs"]
ENTRYPOINT ["tini", "--", "/opt/nexo/docker-entrypoint.sh"]
