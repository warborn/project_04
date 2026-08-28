<!--
  Pasted into README.md under "## Documentation".
  Kept on disk because ai-workflow-scaffold tracks this snippet as a managed file.
-->

## Documentation

This repo is **AI-first**: the docs are written so Cursor, Claude Code, and Codex can
navigate the codebase and contribute with minimal back-and-forth.

- **[`ARCHITECTURE.md`](ARCHITECTURE.md)** — the canonical system map. Start here.
- **[`AGENTS.md`](AGENTS.md)** — hard constraints for any contributor (human or agent).
- **[`.context/`](.context/)** — engineering memory: vision, constraints, decisions (ADRs), patterns, history.
- **`.cursor/rules/*.mdc`** — always-on + scoped guidance (Cursor native; mirrored for Claude Code via [`CLAUDE.md`](CLAUDE.md)).
- **`openspec/`** — spec-driven change workflow (propose → apply → archive). See [`.context/agents/openspec-workflow.md`](.context/agents/openspec-workflow.md).

When you finish substantial work, emit a `## Context-Update Assessment` (see
[`.cursor/rules/context-maintenance.mdc`](.cursor/rules/context-maintenance.mdc)) and update the docs you touched.
