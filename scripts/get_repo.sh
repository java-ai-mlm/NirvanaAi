#!/usr/bin/env bash
# Fetch the pinned Code - OSS release into ./vscode (shallow clone).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TAG="$(node -p "require('$ROOT/upstream/stable.json').tag")"
REPO="$(node -p "require('$ROOT/upstream/stable.json').repository")"
DEST="${1:-$ROOT/vscode}"

if [ -d "$DEST/.git" ]; then
  echo "[get_repo] $DEST already exists; checking tag"
  CURRENT="$(git -C "$DEST" describe --tags --exact-match 2>/dev/null || true)"
  if [ "$CURRENT" != "$TAG" ]; then
    echo "[get_repo] $DEST is at '$CURRENT', expected '$TAG'. Remove it and rerun." >&2
    exit 1
  fi
  exit 0
fi

echo "[get_repo] cloning $REPO @ $TAG"
git clone --depth 1 --branch "$TAG" "$REPO" "$DEST"
git -C "$DEST" rev-parse HEAD > "$ROOT/upstream/.commit"
echo "[get_repo] done: $(cat "$ROOT/upstream/.commit")"
