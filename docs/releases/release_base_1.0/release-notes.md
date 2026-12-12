# NirvanaIDE release_base_1.0: release notes

**Status:** release candidate. It becomes final when the CI gate passes on Windows, macOS and
Linux and the release is approved.
**Upstream:** Code - OSS 1.150.0 (commit `c1c08d4bc39acf595a956a93846b9cd257d466af`, 8 December 2026).

## What you get

- **The complete Code - OSS editor**, rebranded as NirvanaIDE. This includes editing, search, Git, the terminal,
  debugging, tasks, settings, keybindings, profiles, multi-window, notebooks and remote tooling hooks.
- **Extensions from Open VSX.** The Extensions view installs from open-vsx.org. The Microsoft Marketplace is not used.
- **Jupyter notebooks.** The built-in notebook editor works with the MIT-licensed Jupyter and Python extensions from Open VSX.
- **Nirvana themes.** Nirvana Dark (default), Nirvana Dim, Nirvana Light, Nirvana High Contrast Dark and Light.
  Every text/background pair meets WCAG 4.5:1, or 7:1 in the high-contrast themes.
- **Theme Editor** (Command Palette, then *Nirvana: Open Theme Editor*). It can:
  - edit any color and syntax color, with live preview across the whole IDE;
  - check the contrast of every pair, and fix every problem with one click;
  - generate a full palette from one or two seed colors;
  - import and export VS Code theme JSON;
  - save and install a theme, which then appears in the normal theme picker.
- **Privacy by default.** Telemetry is off. NirvanaIDE does not contact Microsoft services.

## Not in this release

- AI features. The Copilot features inherited from Code - OSS are hidden and not shipped; Nirvana AI arrives in 1.2.
- Microsoft-only extensions (Pylance, C/C++ cpptools, Remote-SSH, Live Share, Dev Containers). Open alternatives are on the 1.1 list.
- Settings Sync. A Nirvana Sync service is planned.
- Signed installers. Builds are unsigned until code-signing certificates are in place.

## Known issues

- The `copilot` command-line shim inherited from upstream is still packaged under `bin/copilot-shim`. It is removed in 1.2.
- The Theme Editor edits the 54 most-used color keys and 11 syntax groups directly. Other keys can be found with the filter box.

## Verification

| Check | Result | Where |
| --- | --- | --- |
| Theme contrast suite (5 themes, 30 checks) | Pass | `extensions/nirvana-themes/test` |
| Theme Editor unit suite (13 tests: color maths, model, audit, VSIX packaging) | Pass | `extensions/nirvana-theme-editor/test` |
| Patches apply to the pinned upstream | Pass | `scripts/prepare.sh` |
| Brand and compliance audit (18 checks) | Pass on prepared source | `sentinel/checks/brand-audit.mjs` |
| Theme Editor webview render, no console errors | Pass (headless Chrome) | manual harness |
| Packaged build, Windows / macOS / Linux | Pending first CI run | `.github/workflows/build.yml` |
| Sentinel extension-host suite (11 checks) | Pending first CI run | `sentinel/extension-host` |
| Sentinel UI smoke (7 tests) | Pending first CI run | `sentinel/ui` |

## Upgrade notes

This is a first release. Settings live in `~/.nirvana-ide` and the user-data folder `NirvanaIDE`.
They are separate from VS Code's, so both can be installed side by side.
