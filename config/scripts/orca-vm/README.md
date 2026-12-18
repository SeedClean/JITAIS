# Local Docker workspace environment

This recipe requires Docker, Node.js, OpenSSH and the GitHub CLI on the host. It uses the active `gh` account or `GH_TOKEN`/`GITHUB_TOKEN` for GitHub access. Each container receives its own GitHub authentication and is removed on destroy. The authenticated Docker image contains Codex credentials: keep it private, do not push it to a registry, and rebuild it when the login expires.

Build and authenticate the image locally:

```sh
docker build -t jitais-orca-base config/scripts/orca-vm
docker run -d --name jitais-orca-auth --entrypoint sleep jitais-orca-base infinity
docker exec -it --user orca jitais-orca-auth codex login --device-auth
docker exec --user orca jitais-orca-auth codex login status
docker commit --change='ENTRYPOINT ["/usr/local/bin/orca-docker-ssh-entrypoint"]' jitais-orca-auth jitais-orca-authenticated
docker rm -f jitais-orca-auth
```

The recipe creates an SSH key in `~/.ssh/orca-jitais` and records each container's SSH host key in `~/.ssh/known_hosts`. Never share the private key or the authenticated image. The recipe uses linked worktrees; the remote clone is the primary checkout. The workspace picker reads `orca.yaml` from the primary local checkout, so the recipe is available there after the change is merged.
