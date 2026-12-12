# ADR 0002: Hide inherited Copilot surfaces until Nirvana AI ships

- Status: Accepted, 12 December 2026

## Context

Code - OSS 1.150 integrates GitHub Copilot deeply: `product.json` carries a `defaultChatAgent`
block that the workbench reads in about 135 places, and the repository bundles the MIT-licensed
Copilot extension in `extensions/copilot`. Removing the `defaultChatAgent` block crashes the
onboarding and chat code. Shipping Copilot would put another company's paid AI product at the
center of NirvanaIDE.

## Decision

- Keep `defaultChatAgent` in `product.json`, so upstream code stays stable.
- Patch 0002 defaults `chat.disableAIFeatures` to `true`. This is upstream's own switch, and it hides chat, inline suggestions and Copilot prompts.
- Patch 0003 skips packaging `extensions/copilot` unless `NIRVANA_SHIP_COPILOT=1`.
- In 1.2, Nirvana AI registers its own chat participant and inline-completion provider.
  `defaultChatAgent` is then repointed to Nirvana AI, and patch 0002 is replaced.

## Consequences

- Users who want Copilot can set `chat.disableAIFeatures` to `false` and install it themselves where its license allows.
- The `bin/copilot-shim` launcher still ships in 1.0. It is listed as a known issue and is removed in 1.2.
