<p align="center"><img src="branding/out/png/nirvana-128.png" width="96" alt="NirvanaIDE logo"></p>

# NirvanaIDE

NirvanaIDE is a lightweight, AI-native IDE built on Code - OSS. This repository holds
everything that turns a pinned Code - OSS release into NirvanaIDE: branding, a small set
of patches, built-in Nirvana extensions, the Sentinel test tool, and the build and release
pipeline. It does not carry a copy of the VS Code source tree; the build fetches it.

**Current release line:** `release_base_1.0`. This is the full Code - OSS feature set, rebranded,
with Open VSX extensions, Jupyter-ready notebooks, the Nirvana themes and the visual Theme Editor.
There are no AI features yet; Nirvana AI arrives in 1.2. The roadmap is in
`docs/releases/README.md`.

## Repository layout

| Path | What it is |
| --- | --- |
| `upstream/stable.json` | The pinned Code - OSS tag (currently `1.150.0`) |
| `product.json` | NirvanaIDE identity and services, merged over upstream's `product.json` |
| `patches/` | Source patches, kept minimal so monthly upstream merges stay cheap |
| `branding/` | Logo source (`logo.svg`), generator, generated icons in `out/` |
| `extensions/nirvana-themes` | Nirvana Dark, Dim, Light, High Contrast Dark and Light |
| `extensions/nirvana-theme-editor` | Visual theme editor with live preview, contrast checks and one-click install |
| `sentinel/` | Nirvana Sentinel: brand audit, extension-host suite, Electron UI smoke tests |
| `scripts/` | `get_repo.sh`, `prepare.sh`, `build.sh`, `merge-product.mjs`, `test.sh` |
| `docs/` | Decision records, release notes per version, feature parity register |
| `.github/workflows/build.yml` | CI: unit tests, then builds and the Sentinel gate on Linux, macOS and Windows |

## Build

Requirements: the Node version in `vscode/.nvmrc` (24.x for 1.150), pnpm (via corepack), Python 3,
a C/C++ toolchain, and network access to github.com and electronjs.org.
Linux also needs `libx11-dev libxkbfile-dev libsecret-1-dev libkrb5-dev`.

```bash
scripts/build.sh linux x64        # or: darwin arm64 | darwin x64 | win32 x64 | win32 arm64
# output: NirvanaIDE-<platform>-<arch>/
```

Step by step: `scripts/get_repo.sh` clones the pinned tag into `vscode/`, `scripts/prepare.sh`
applies branding, patches and extensions, then upstream's own build runs (`pnpm install`,
`npm run gulp vscode-<platform>-<arch>-min`).

For a development loop on the prepared sources, run `cd vscode && pnpm install && npm run compile && ./scripts/code.sh`.

## Test

```bash
scripts/test.sh                        # unit tests + patch/brand audit (no Electron needed)
NIRVANA_BIN=NirvanaIDE-linux-x64/nirvana-ide xvfb-run -a node sentinel/run-extension-tests.mjs
NIRVANA_BIN=NirvanaIDE-linux-x64/nirvana-ide xvfb-run -a npx --prefix sentinel playwright test -c sentinel/ui
```

The gate rule from the approved plan applies: a component is done only when its end-to-end suite
passes on a packaged build on all three operating systems.

## Updating upstream

Change `upstream/stable.json` to the new tag, run `scripts/test.sh`, and fix any patch that no
longer applies. Each upstream bump is a minor NirvanaIDE release with its own release notes.

## Placeholders to set before the first public build

- GitHub repository is `java-ai-mlm/NirvanaAi` (set in `product.json`: `licenseUrl`, `reportIssueUrl`).
- Documentation domain `docs.nirvanaide.dev` and bundle ID `dev.nirvanaide.NirvanaIDE`.
- Code-signing certificates (Windows Authenticode, Apple Developer ID and notarization) for release builds.

## License

NirvanaIDE's own code is MIT (see `LICENSE`). Code - OSS is MIT, Copyright Microsoft Corporation;
see `NOTICE.md`. NirvanaIDE is not affiliated with Microsoft.
