FROM node:24-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssh-server git gh python3 make g++ ca-certificates curl sudo \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global @openai/codex pnpm@12.18.0 bun@1.4.5 \
    && useradd --create-home --shell /bin/bash orca && usermod -p "*" orca \
    && mkdir -p /run/sshd /home/orca/.ssh \
    && chmod 700 /home/orca/.ssh \
    && chown -R orca:orca /home/orca/.ssh \
    && rm -f /etc/ssh/ssh_host_*
COPY docker-ssh-entrypoint.sh /usr/local/bin/orca-docker-ssh-entrypoint
RUN chmod 755 /usr/local/bin/orca-docker-ssh-entrypoint
ENTRYPOINT ["/usr/local/bin/orca-docker-ssh-entrypoint"]
