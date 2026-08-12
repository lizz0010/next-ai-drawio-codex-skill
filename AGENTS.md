# Agent Instructions

## Agent skills

### Issue tracker

Issues for this repository live in GitHub Issues and should be managed with `gh`. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository. Read the root `CONTEXT.md` and relevant records in `docs/adr/` when they exist. See `docs/agents/domain.md`.

## Repository constraints

- This is an unofficial community plugin for Next AI Draw.io; do not present it as an official project.
- Keep the MCP dependency pinned and do not modify the upstream MCP source.
- Preserve the safe Draw.io workflow: confirm briefs before generation, preserve manual edits, avoid overwriting existing files, and validate exported XML.
- Use focused branches and pull requests for repository changes. Do not publish or release without explicit authorization.
- Run `npm run check` for the baseline test and catalog gate. Run MCP smoke or E2E checks only when the required network, browser, and MCP environment is available.
