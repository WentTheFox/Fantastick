#!/usr/bin/env bash
# Run a command with the dev secrets from OpenBao in its environment (used by `pnpm dev:app` and `pnpm dev:queue`).
#   setup/dev/with-secrets.sh <command> [args...]
# Logs in with the AppRole in ~/.config/openbao/fantastick/{role_id,secret_id}.
set -euo pipefail
export BAO_ADDR="${BAO_ADDR:-https://openbao.went.local}"
creds="${BAO_CREDS_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/openbao/fantastick}"
BAO_TOKEN="$(bao write -field=token auth/approle/login role_id=@"$creds/role_id" secret_id=@"$creds/secret_id")"
export BAO_TOKEN
# Skip empty values so unset optional settings keep their defaults instead of becoming empty strings.
secrets="$(bao kv get -format=json -mount=secret fantastick/dev | jq -r '.data.data | to_entries[] | select(.value != null and (.value | tostring | length) > 0) | "export \(.key)=\(.value | tostring | @sh)"')"
unset BAO_TOKEN
eval "$secrets"
exec "$@"
