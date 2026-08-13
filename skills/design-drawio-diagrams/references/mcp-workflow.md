# Next AI Draw.io MCP workflow (optional preview adapter)

The default path is Codex-only rendering: use the shared `render-diagram.mjs` specification to produce the inline SVG preview, validated `.drawio`, and passive diagrams.net edit URL. The URL does not start a browser. Use this MCP workflow only after the user explicitly requests a live Draw.io preview, inspection, or manual editor changes; MCP may open a browser.

## Before tool calls

Confirm that the brief is approved and that the `drawio` MCP server is available. Resolve a non-overwriting output path under the user's current project. Keep the intended page list and stable node IDs in working context.

## New diagram

1. Call `start_session`.
2. Call `create_new_diagram` once with the complete initial XML.
3. Review the browser preview or tool response.
4. Call `export_diagram` for the editable `.drawio` source.
5. Export PNG or SVG only when requested.

`create_new_diagram` replaces the whole document. Never call it to add a page or make a small follow-up edit.

## Existing diagram

1. Call `start_session` when no active session exists.
2. Call `load_diagram` with the supplied `.drawio` file.
3. Call `list_pages` when page selection is uncertain.
4. Call `get_diagram` before editing so IDs and user changes are current.
5. Call `edit_diagram` with targeted changes.
6. Call `export_diagram` to a new path unless the user explicitly approved replacement.

Use `add_page`, `rename_page`, and `delete_page` for page operations. Obtain approval before splitting content into multiple pages.

## Manual-edit conflicts

When a tool reports stale or unseen changes, do not retry the old mutation blindly. Call `get_diagram`, reconcile the latest XML and IDs, then issue a smaller `edit_diagram` change. Preserve unrelated formatting and content.

## Failure recovery

- MCP missing or disabled: stop and show plugin installation or MCP enablement steps.
- Browser did not open: return the session URL if the tool supplied one.
- Image cannot be inspected: ask for a structured text description.
- Export path exists: choose the next `-vN` path.
- Validation critical error: inspect, repair with `edit_diagram`, re-export, and retry validation up to two times.
- Remaining critical errors after two loops: stop and report them; do not claim completion.
