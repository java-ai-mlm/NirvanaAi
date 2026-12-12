#!/usr/bin/env bash
# Local gate that needs no Electron: unit tests, generated-file freshness, patches + brand audit.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "== themes are up to date"
node extensions/nirvana-themes/build-themes.mjs >/dev/null
git diff --quiet -- extensions/nirvana-themes/themes 2>/dev/null || { echo "Generated themes changed; commit them."; exit 1; }

echo "== theme contrast tests"
(cd extensions/nirvana-themes && node --test 2>&1 | grep -E '^# (pass|fail)')
echo "== theme editor tests"
(cd extensions/nirvana-theme-editor && node --test 2>&1 | grep -E '^# (pass|fail)')
for f in extensions/nirvana-theme-editor/src/*.js extensions/nirvana-theme-editor/media/editor.js sentinel/extension-host/index.js; do node --check "$f"; done

echo "== patches + product + brand audit on pinned upstream"
VSC="${VSC:-$ROOT/vscode}"
"$ROOT/scripts/get_repo.sh" "$VSC"
git -C "$VSC" checkout -q . && git -C "$VSC" clean -fdq -e node_modules
"$ROOT/scripts/prepare.sh" "$VSC" >/dev/null
node sentinel/checks/brand-audit.mjs "$VSC" | tail -1
echo "== all local checks passed"
