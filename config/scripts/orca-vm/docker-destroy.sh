#!/usr/bin/env bash
set -euo pipefail
payload="$(cat)"
id="$(node -e 'const x=JSON.parse(process.argv[1]); process.stdout.write(x.recipeResult?.userData?.resourceId || "")' "$payload")"
if [ -z "$id" ]; then
  instance="$(node -e 'const x=JSON.parse(process.argv[1]); process.stdout.write(x.instanceId || "")' "$payload")"
  [ -n "$instance" ] || { echo 'Missing container ID and instance ID' >&2; exit 1; }
  id="orca-jitais-$(printf '%s' "$instance" | tr -c '[:alnum:]_.-' '-')"
fi
docker rm -f "$id" >&2
port="$(node -e 'const x=JSON.parse(process.argv[1]); process.stdout.write(String(x.recipeResult?.userData?.port || ""))' "$payload")"
host_key="$(node -e 'const x=JSON.parse(process.argv[1]); process.stdout.write(x.recipeResult?.userData?.hostKey || "")' "$payload")"
known_hosts="$HOME/.ssh/known_hosts"
if [ -n "$port" ] && [ -n "$host_key" ] && [ -f "$known_hosts" ]; then
  existing="$(ssh-keygen -F "[127.0.0.1]:$port" -f "$known_hosts" | sed '/^#/d' || true)"
  if [ "$existing" = "[127.0.0.1]:$port $host_key" ]; then
    ssh-keygen -R "[127.0.0.1]:$port" -f "$known_hosts" >/dev/null
  fi
fi
