# Domain Docs

This repository uses a single-context documentation layout.

## Before exploring

- Read `CONTEXT.md` at the repository root when it exists.
- Read relevant decisions in `docs/adr/` when they exist.
- If those files do not exist, proceed without treating their absence as an issue.

## Expected layout

```text
/
├── CONTEXT.md
└── docs/
    ├── adr/
    └── agents/
```

The domain documentation should describe the plugin boundary, Draw.io validation model, MCP integration, and user-facing workflow constraints. Use its established vocabulary in issue titles, plans, tests, and code comments. If a decision conflicts with an existing ADR, call out the conflict before changing behavior.
