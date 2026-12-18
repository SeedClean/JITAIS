#!/usr/bin/env bash
set -euo pipefail
: "${ORCA_SSH_PUBLIC_KEY:?ORCA_SSH_PUBLIC_KEY is required}"
install -d -m 700 -o orca -g orca /home/orca/.ssh
printf '%s\n' "$ORCA_SSH_PUBLIC_KEY" > /home/orca/.ssh/authorized_keys
chown orca:orca /home/orca/.ssh/authorized_keys
chmod 600 /home/orca/.ssh/authorized_keys
ssh-keygen -A >&2
exec /usr/sbin/sshd -D -e
