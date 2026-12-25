#!/usr/bin/env bash
# Exercise the exact server installer without any SSH credentials.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
base=${SITE_BASE:-/}
release="$PWD/deploy/release.py"
tar -czf "$tmp/site.tgz" -C .vitepress/dist .
cd "$tmp"
touch .llm101-site
digest=$(python3 -c 'import hashlib; print(hashlib.sha256(open("site.tgz", "rb").read()).hexdigest())')
install_site() {
  python3 "$release" install "$1-1-abcdef0" "$base" site.tgz "$2"
}
install_site 1 "$digest"
test "$(readlink current)" = releases/1-1-abcdef0
if install_site 2 invalid; then exit 1; fi
test "$(readlink current)" = releases/1-1-abcdef0
install_site 3 "$digest"
test "$(readlink current)" = releases/3-1-abcdef0
if install_site 2 "$digest"; then exit 1; fi
test "$(readlink current)" = releases/3-1-abcdef0
python3 "$release" rollback 1-1-abcdef0 "$base"
test "$(readlink current)" = releases/1-1-abcdef0
test -s "current${base}index.html"
test -n "$(find "immutable${base}assets" -name '*.lean.js' -print -quit)"
echo '已验证校验失败保护、原子切换、过期批次保护、静态资源保留与回滚。'
