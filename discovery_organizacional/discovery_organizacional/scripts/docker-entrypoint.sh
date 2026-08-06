#!/usr/bin/sh
# Garante volume de documentos gravável pelo nextjs (uid 1001).
# Volumes Docker novos costumam ser root:root — sem isso, ensureStorageRoot falha com EACCES.
# Shebang /usr/bin/sh: evita falha se o symlink /bin → usr/bin estiver corrompido no host.
set -eu

STORAGE_PATH="${DOCUMENTS_STORAGE_PATH:-/data/documents}"

if [ "$(id -u)" = "0" ]; then
  mkdir -p "${STORAGE_PATH}/processes"
  # chown pode falhar em mounts estranhos — não derruba o container
  chown -R nextjs:nodejs "${STORAGE_PATH}" 2>/dev/null || true

  if command -v setpriv >/dev/null 2>&1; then
    exec setpriv --reuid=1001 --regid=1001 --clear-groups -- "$@"
  fi
  if command -v runuser >/dev/null 2>&1; then
    exec runuser -u nextjs -- "$@"
  fi
  echo "warn: sem setpriv/runuser; seguindo como root" >&2
fi

exec "$@"
