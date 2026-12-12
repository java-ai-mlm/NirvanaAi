# ADR 0001: Build NirvanaIDE as a patch set over pinned Code - OSS releases

- Status: Accepted, 12 December 2026
- Plan reference: Phase A plan, decision 1 (IDE foundation)

## Context

NirvanaIDE needs every Code - OSS feature on day one (`release_base_1.0`) and must take
monthly upstream releases cheaply for years. A long-lived fork branch drifts: every upstream
release becomes a large merge.

## Decision

Keep NirvanaIDE's changes outside the upstream tree and apply them at build time, the model
VSCodium has proven since 2018:

1. `upstream/stable.json` pins one upstream tag.
2. `product.json` overrides identity and services (name, data folders, installer IDs, Open VSX).
3. `patches/` holds the few source edits that cannot be configured; each one is small and named.
4. Features live in built-in extensions (`extensions/nirvana-*`) and, from 1.2, in the separate
   Nirvana AI engine process. Not in upstream files.
5. CI applies everything to the pinned tag, builds, and runs the Sentinel gate on three operating systems.

## Consequences

- An upstream bump is a one-line change plus patch fixes. Patch count is a tracked health metric (target: 10 or fewer).
- Deep workbench changes (for example the Agents board in 3.0) still need patches. Each gets its own ADR.
- The repository is small; contributors run `scripts/get_repo.sh` to fetch upstream.

## Patches in release_base_1.0

| Patch | Why |
| --- | --- |
| 0001-telemetry-off-by-default | Privacy requirement: no telemetry unless the user opts in |
| 0002-hide-copilot-ai-by-default | Upstream's chat UI is wired to GitHub Copilot. It stays hidden until Nirvana AI replaces it in 1.2 (see ADR 0002) |
| 0003-do-not-package-copilot | Keeps GitHub's Copilot extension out of NirvanaIDE builds |
