#!/usr/bin/env bash
# Fetch the pinned Code - OSS release into ./vscode (shallow clone).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Read the pin with a path relative to $ROOT: on Windows (Git Bash) $ROOT is a POSIX path
# like /d/a/repo that native Node cannot open when it is embedded in a script string.
pin() { (cd "$ROOT" && node -p "JSON.parse(require('fs').readFileSync('upstream/stable.json', 'utf8'))['$1']"); }
TAG="$(pin tag)"
REPO="$(pin repository)"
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
