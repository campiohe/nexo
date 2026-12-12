#!/bin/sh
# Entrypoint of the Nexo Server image (server-cli/Dockerfile). Arguments are nexo-server's: none (or only
# options such as --name) starts the server; a command (status, invite, backup…) runs that instead.
set -eu
data="${DATA_DIR:-/data}"

case "${1:-}" in
  "" | -*)
    # A container starts with fresh process IDs, so a lock left behind by a killed run can name a PID
    # that is in use again, and the server would think it is already running. Nothing else can be running
    # in this new container, so the lock is stale by definition.
    rm -f "$data/nexo-server.lock"

    # First start without a terminal (docker run -d, Compose): set up from the environment instead of
    # asking. A password is generated unless SERVER_PASSWORD is set; it's printed in the log once
    # (docker logs) and `nexo-server invite` shows it again.
    if [ ! -f "$data/config.json" ] && [ ! -t 0 ]; then
      case " $* " in
        *" --name"* | *" --password"* | *" --no-password"*) ;; # set up by the given options
        *)
          if [ -n "${SERVER_PASSWORD:-}" ]; then set -- --password "$SERVER_PASSWORD" "$@"; fi
          set -- --name "${SERVER_NAME:-Nexo}" "$@"
          ;;
      esac
    fi
    ;;
esac

exec node /opt/nexo/nexo-server.cjs "$@"
