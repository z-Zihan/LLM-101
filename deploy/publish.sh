#!/usr/bin/env bash
# Upload only the built site. Pass SSH credentials as environment secrets.
set -euo pipefail
umask 077
: "${DEPLOY_HOST:?}" "${DEPLOY_USER:?}" "${DEPLOY_KEY:?}" "${DEPLOY_KNOWN_HOSTS:?}"
[[ $DEPLOY_HOST =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ && $DEPLOY_USER =~ ^[a-z_][a-z0-9_-]*$ ]]
base=${SITE_BASE:-/}
[[ $base =~ ^/([A-Za-z0-9_-]+/)*$ ]]
id="${GITHUB_RUN_NUMBER:?}-${GITHUB_RUN_ATTEMPT:?}-${GITHUB_SHA:?}"
[[ $id =~ ^[0-9]+-[0-9]+-[0-9a-f]{40}$ ]]
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
printf '%s\n' "$DEPLOY_KEY" > "$tmp/key"
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" > "$tmp/hosts"
ssh_opts=(-i "$tmp/key" -o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
          -o UserKnownHostsFile="$tmp/hosts" -o GlobalKnownHostsFile=/dev/null)
tar -C .vitepress/dist -czf "$tmp/site.tgz" .
digest=$(sha256sum "$tmp/site.tgz" | cut -d' ' -f1)
remote="$DEPLOY_USER@$DEPLOY_HOST"
file="/srv/llm-101/incoming/$id.tgz"
scp "${ssh_opts[@]}" "$tmp/site.tgz" "$remote:$file"
ssh "${ssh_opts[@]}" "$remote" \
  "cd /srv/llm-101 && python3 - install $id $base $file $digest && rm -- $file" < deploy/release.py
