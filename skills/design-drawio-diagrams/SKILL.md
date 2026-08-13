---
name: design-drawio-diagrams
description: Use when creating, materially rebuilding, or incrementally editing flowcharts, swimlanes, architecture diagrams, sequence diagrams, ERDs, roadmaps, or other editable Draw.io diagrams from natural language or image references.
---

# Design Draw.io Diagrams

Create, edit, or use an image reference through one visual-first workflow. The renderer in `scripts/render-diagram.mjs` is the single source of truth for SVG previews, editable `.drawio` files, and diagrams.net edit links. This is an unofficial community plugin for Next AI Draw.io.

## Load by branch

- For every task, read `references/catalog.json` and choose from its 16 structures and 5 styles.
- For a selected structure, read its guide in `references/structures/`; read `references/styles/style-guide.md` for style semantics.
- For AWS, Azure, GCP, or Kubernetes symbols, read only the matching file in `references/symbols/`.
- Before an explicit live MCP session, read `references/mcp-workflow.md`.
- Before using the renderer, read `references/diagram-spec.md`.

## Decide the workflow

Classify the request before drawing:

- **New or material rebuild:** use the planning and three-candidate flow below.
- **Small incremental edit:** load/read the existing diagram, preserve unrelated manual content, modify only the requested elements, then regenerate the final preview and files. Skip candidate selection.

## New and material rebuild flow

This is the planning phase for a new diagram or material rebuild.

1. **Plan.** In a host with non-mutating Plan Mode, begin there: clarify the goal, audience, entities, relationships, detail, page plan, and constraints. Then switch to Default mode to render and write candidate files. If the host cannot switch modes, perform the equivalent internal planning step. Planning is mandatory.
2. **Clarify.** Reuse supplied facts. Ask one question at a time and ask a maximum of five essential questions. Present a 5-8-line diagram brief and wait for the user's confirmation.
3. **Render exactly three candidates.** Use the shared specification and renderer to create three real SVG files under `diagrams/<slug>/candidates/`. Keep core business content the same, while changing both structure and style. Each candidate must have a name, suitable scenario, and one tradeoff. Display all three SVGs directly in the conversation.
4. **Pause for selection.** The user must choose 1, 2, or 3, or request a candidate adjustment. Do not create the formal final diagram before a selection. A request to adjust restarts candidate rendering with exactly three candidates.
5. **Generate the final diagram.** Apply the selected direction through one specification. Use `writeDiagramArtifacts` or the equivalent CLI; it writes the SVG and `.drawio` together, validates the XML, and uses `-v2`, `-v3`, and later suffixes when files already exist.

## Visual-first final handoff

Always deliver the formal result in this order:

1. Embed the final SVG preview in the response first: `![Diagram name](absolute/path/to/diagram.svg)`.
2. State the diagram name, structure, style, page count, and Draw.io validation result.
3. Provide a local `.drawio` edit link: `[编辑本地图表](absolute/path/to/diagram.drawio)` (or the user's language) beneath the preview.
4. Provide `在 Draw.io 在线编辑` as the generated diagrams.net edit URL (`#create=`). The URL is created by Node's `zlib.deflateRawSync()` and is a link only; it does not launch a browser or MCP session. If it exceeds the safe length limit, give the local link and explain that an explicit MCP live session is available.

Do not make a source path the main result, and do not provide only a `.drawio` file. The default output names are:

```text
diagrams/<slug>/<slug>.svg
diagrams/<slug>/<slug>.drawio
diagrams/<slug>/candidates/01-<direction>.svg
diagrams/<slug>/candidates/02-<direction>.svg
diagrams/<slug>/candidates/03-<direction>.svg
```

## Shared renderer contract

Read `references/diagram-spec.md`. Build one spec containing pages, groups/swimlanes, nodes, edges, labels, coordinates, structure, and style. The renderer must produce both primary artifacts from that same spec. SVG must contain `<title>`, `<desc>`, `role="img"`, and a resolving `aria-labelledby`. Run the installed validator against the generated `.drawio`; repair critical errors locally for at most two repair loops and report remaining warnings honestly.

Example command for a final artifact:

```text
node "<skill-directory>/scripts/render-diagram.mjs" --spec <spec.json> --output-dir diagrams
```

Resolve `<skill-directory>` as the absolute skill directory containing this loaded `SKILL.md`; never assume the user's current project contains the installed skill. The renderer does not start a browser and does not call MCP.

## Explicit MCP live session only

Use MCP only when the user asks for a live Draw.io session, in-app inspection, or manual editor interaction. Starting an MCP session can open Draw.io; that is intentionally separate from Codex-only rendering and the click-to-open online URL.

For a new live diagram: `start_session` → `create_new_diagram` → `export_diagram`.

For an existing live diagram: `start_session` → `load_diagram` → `get_diagram` → `edit_diagram` → `export_diagram`.

After loading, `get_diagram` is mandatory before the first edit. Use `list_pages` optionally when page selection is uncertain. Use `add_page`, `rename_page`, or `delete_page` for page operations; never use `create_new_diagram` to add a page. Preserve manual edits and do not overwrite existing files.

## Safe questions and validation

- Follow the user's language for questions, labels, brief, and handoff.
- Default to one page; propose additional pages only when complexity requires them and wait for approval.
- Keep stable meaningful IDs, semantic groups, concise edge labels, and readable routing.
- Validate with:

```text
node "<skill-directory>/scripts/validate-drawio.mjs" <path-to-drawio>
```

- Treat malformed XML, duplicate IDs, missing references/geometry, invalid roots, and invalid coordinates as critical. Never claim success without the validator output.
- Do not submit, publish, or upload a diagram elsewhere without explicit authorization.
