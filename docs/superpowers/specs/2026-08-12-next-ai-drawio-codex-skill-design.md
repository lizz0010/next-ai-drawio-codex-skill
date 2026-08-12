# Next AI Draw.io Codex Skill v0.1 Design

## Purpose

Build an independent Codex plugin that turns the Next AI Draw.io MCP server into a guided diagram-design experience. The plugin recommends appropriate diagram structures and visual styles, asks only essential questions, confirms a brief, creates or edits the diagram through MCP, and validates the saved `.drawio` document.

## Product decisions

- Audience: technical and general office users.
- Distribution: GitHub repository and local Codex plugin.
- Modes: create from text, edit an existing `.drawio`, or use an image reference when the host supports vision.
- Interaction: recommend two or three structure/style combinations, ask one missing question at a time, and stop after three to five questions.
- Confirmation: show a five-to-eight-line brief and wait before generation.
- Output: browser preview plus a non-overwriting `.drawio` file in `diagrams/`; PNG and SVG are optional.
- Editing: preserve manual edits and use incremental MCP operations unless the user explicitly requests a rebuild.
- Pages: default to one page; require approval before splitting a complex graph.
- Language: follow the user's language while preserving necessary technical terms.

## Architecture

The repository is a Codex plugin with one skill, `design-drawio-diagrams`, and a pinned stdio MCP dependency, `@next-ai-drawio/mcp-server@0.2.3`. `SKILL.md` is a compact workflow router. Detailed structure, style, symbol, and MCP guidance lives under `references/`. Dependency-free Node.js scripts validate the catalog and exported Draw.io XML.

The catalog is data-driven. It defines seven structure families and five styles, including bilingual labels, applicability signals, layout guidance, compatible styles, and question hints. Cloud symbol references use built-in Draw.io shape identifiers for common AWS, Azure, GCP, and Kubernetes services and fall back to generic shapes.

## Required workflow

1. Detect create, edit, or image-reference mode.
2. Extract facts already supplied by the user.
3. Read the catalog and recommend two or three combinations.
4. Let the user select one combination.
5. Ask one missing essential question at a time, no more than five.
6. Present and confirm a short brief.
7. Use the required MCP sequence.
8. Export without overwriting an existing file.
9. Validate the document and attempt at most two repair loops for critical errors.
10. Report the output and any unresolved warnings honestly.

## MCP sequencing

- New: `start_session`, `create_new_diagram`, `export_diagram`.
- Existing: `start_session`, `load_diagram`, optional `list_pages`, required `get_diagram`, `edit_diagram`, `export_diagram`.
- New page: `add_page`; never call `create_new_diagram` to add a page.
- Follow-up edit: refresh with `get_diagram` when state or IDs may be stale, then use `edit_diagram`.

## Validation

Catalog validation checks required fields, unique IDs, file references, style references, and compatibility. Draw.io validation checks XML shape, page roots, duplicate IDs per page, parent/source/target references, geometry, negative or out-of-canvas positions, obvious axis-aligned overlap, and page-density warnings. Critical errors block a completion claim.

## Boundaries

Version 0.1 does not fetch online templates, parse complex PDF or Word documents, fork the MCP server, or bundle unverified vendor artwork. It requires Node.js 18 or newer. A missing MCP server, unsupported image input, or unresolved edit conflict must produce recovery instructions rather than a false success report.
