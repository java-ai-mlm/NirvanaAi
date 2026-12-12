#!/usr/bin/env bash
# Turn a pristine Code - OSS checkout into NirvanaIDE sources.
# Idempotent only on a clean checkout: run scripts/get_repo.sh first (or `git -C vscode checkout .`).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VSC="${1:-$ROOT/vscode}"
[ -f "$VSC/product.json" ] || { echo "[prepare] no Code - OSS checkout at $VSC" >&2; exit 1; }

echo "[prepare] 1/5 patches"
for p in "$ROOT"/patches/*.patch; do
  echo "  - $(basename "$p")"
  git -C "$VSC" apply --check "$p"
  git -C "$VSC" apply "$p"
done

echo "[prepare] 2/5 product.json"
node "$ROOT/scripts/merge-product.mjs" "$VSC/product.json" "$ROOT/product.json"

echo "[prepare] 3/5 branding assets"
OUT="$ROOT/branding/out"
[ -f "$OUT/code.png" ] || python3 "$ROOT/branding/generate.py"
cp "$OUT/code.png"          "$VSC/resources/linux/code.png"
cp "$OUT/code.ico"          "$VSC/resources/win32/code.ico"
cp "$OUT/code_150x150.png"  "$VSC/resources/win32/code_150x150.png"
cp "$OUT/code_70x70.png"    "$VSC/resources/win32/code_70x70.png"
cp "$OUT/code.icns"         "$VSC/resources/darwin/code.icns"
cp "$OUT/code-icon.svg"     "$VSC/src/vs/workbench/browser/media/code-icon.svg"
for v in dark light hcDark hcLight; do
  cp "$OUT/letterpress-$v.svg" "$VSC/src/vs/workbench/browser/parts/editor/media/letterpress-$v.svg"
done
[ -f "$VSC/resources/server/code-192.png" ] && cp "$ROOT/branding/out/png/nirvana-256.png" "$VSC/resources/server/code-192.png" || true
[ -f "$VSC/resources/server/code-512.png" ] && cp "$ROOT/branding/out/png/nirvana-512.png" "$VSC/resources/server/code-512.png" || true

echo "[prepare] 4/5 built-in Nirvana extensions"
for ext in "$ROOT"/extensions/*/; do
  name="$(basename "$ext")"
  rm -rf "$VSC/extensions/$name"
  mkdir -p "$VSC/extensions/$name"
  # Copy runtime files only (no tests, no generators).
  (cd "$ext" && find . -type f ! -path './test/*' ! -name '*.test.*' ! -name 'build-*.mjs' -print0 | xargs -0 -I{} cp --parents {} "$VSC/extensions/$name/")
  echo "  - $name"
done

echo "[prepare] 5/5 notices"
cp "$ROOT/NOTICE.md" "$VSC/NIRVANA-NOTICE.md"

echo "[prepare] done. NirvanaIDE sources ready in $VSC"
