#!/usr/bin/env bash
# Build NirvanaIDE for one platform.
#   scripts/build.sh <platform> <arch>     e.g.  linux x64 | darwin arm64 | win32 x64
# Output: ./VSCode-<platform>-<arch>/ (upstream's folder name), renamed to ./NirvanaIDE-<platform>-<arch>/
# Needs the upstream toolchain: Node from vscode/.nvmrc, pnpm (via corepack), Python 3, a C/C++ toolchain,
# and network access to electronjs.org (headers) and github.com (Electron, built-in extensions).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PLATFORM="${1:?platform: linux|darwin|win32}"
ARCH="${2:?arch: x64|arm64}"

"$ROOT/scripts/get_repo.sh"
git -C "$ROOT/vscode" checkout -q . && git -C "$ROOT/vscode" clean -fdq -e node_modules
"$ROOT/scripts/prepare.sh"

cd "$ROOT/vscode"
WANT_NODE="$(cat .nvmrc)"
if [ "$(node -v)" != "v$WANT_NODE" ]; then
  echo "[build] warning: Node $(node -v) found, upstream expects v$WANT_NODE" >&2
fi

corepack enable
export VSCODE_SKIP_NODE_VERSION_CHECK=1
pnpm install --frozen-lockfile

npm run gulp "vscode-$PLATFORM-$ARCH-min"

OUT="$ROOT/NirvanaIDE-$PLATFORM-$ARCH"
rm -rf "$OUT"
mv "$ROOT/VSCode-$PLATFORM-$ARCH" "$OUT"
echo "[build] done: $OUT"
