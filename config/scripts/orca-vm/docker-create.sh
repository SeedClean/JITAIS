#!/usr/bin/env bash
set -euo pipefail
export ORCA_BACKGROUND_LAUNCH=1
cd "$(dirname "$0")/../../.."
image="${ORCA_DOCKER_IMAGE:-jitais-orca-authenticated}"
instance="${ORCA_VM_INSTANCE_ID:-$(date +%s)-$$}"
name="orca-jitais-$(printf '%s' "$instance" | tr -c '[:alnum:]_.-' '-')"
key_dir="${HOME}/.ssh/orca-jitais"
key="$key_dir/id_ed25519"
mkdir -p "$key_dir"
chmod 700 "$key_dir"
if [ ! -f "$key" ]; then ssh-keygen -q -t ed25519 -N '' -f "$key" >&2; fi
[ -f "$key.pub" ] || { echo 'Missing SSH public key' >&2; exit 1; }
repo_url="${ORCA_REPO_URL:-$(git remote get-url origin)}"
token="${GH_TOKEN:-${GITHUB_TOKEN:-}}"
if [ -z "$token" ]; then token="$(gh auth token)"; fi
[ -n "$token" ] || { echo 'GitHub authentication is required' >&2; exit 1; }
created=0
cleanup() { if [ "$created" = 1 ]; then docker rm -f "$name" >&2 || true; fi; }
trap cleanup EXIT
container="$(docker run -d --name "$name" -p 127.0.0.1::22 -e "ORCA_SSH_PUBLIC_KEY=$(cat "$key.pub")" "$image")"
created=1
printf '%s' "$token" | docker exec -i --user orca "$container" gh auth login --hostname github.com --with-token >&2
unset token
docker exec --user orca "$container" gh auth setup-git >&2
docker exec --user orca -e GIT_TERMINAL_PROMPT=0 "$container" git clone "$repo_url" /home/orca/repo >&2
port="$(docker port "$container" 22/tcp | sed -n 's/^127\.0\.0\.1://p')"
[ -n "$port" ] || { echo 'Docker did not publish an SSH port' >&2; exit 1; }
for _ in $(seq 1 50); do
  if docker exec "$container" test -s /etc/ssh/ssh_host_ed25519_key.pub; then break; fi
  sleep .1
done
host_key="$(docker exec "$container" cat /etc/ssh/ssh_host_ed25519_key.pub)"
mkdir -p "$HOME/.ssh"
touch "$HOME/.ssh/known_hosts"
chmod 600 "$HOME/.ssh/known_hosts"
ssh-keygen -R "[127.0.0.1]:$port" -f "$HOME/.ssh/known_hosts" >/dev/null 2>&1 || true
printf '[127.0.0.1]:%s %s\n' "$port" "$host_key" >> "$HOME/.ssh/known_hosts"
ssh -i "$key" -p "$port" -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes orca@127.0.0.1 'test -d /home/orca/repo/.git && codex --version' >&2
node -e 'const [id,port,key,hostKey]=process.argv.slice(1); console.log(JSON.stringify({schemaVersion:1,connection:{type:"ssh",projectRoot:"/home/orca/repo",target:{label:"JITAIS Docker",host:"127.0.0.1",port:Number(port),username:"orca",identityFile:key,identitiesOnly:true}},userData:{resourceId:id,port:Number(port),hostKey}}))' "$container" "$port" "$key" "$host_key"
created=0
