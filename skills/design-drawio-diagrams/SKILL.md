---
name: design-drawio-diagrams
description: Design, create, and edit Draw.io diagrams through the Next AI Draw.io MCP server. Use when a user asks for a flowchart, decision tree, swimlane, system or cloud architecture, sequence diagram, ERD, domain model, mind map, organization chart, responsibility map, timeline, roadmap, dependency map, an editable .drawio file, an incremental change to an existing diagram, or a diagram based on an image reference. Recommend templates and styles, clarify requirements, confirm a diagram brief, preserve manual edits, and validate the exported result.
---

# Design Draw.io Diagrams

Create, edit, or use an image reference to produce clear, editable Draw.io diagrams. Use the bundled catalog for recommendations and write the validated `.drawio` source directly in the user's project by default. The `drawio` MCP tools are an opt-in preview and manual-edit adapter.

## Load only what you need

- Read `references/catalog.json` before recommending a structure or style.
- Read the selected family guide in `references/structures/` and `references/styles/style-guide.md` after the user chooses.
- Read `references/symbols/<provider>.md` only for AWS, Azure, GCP, or Kubernetes content.
- Read `references/mcp-workflow.md` immediately before calling MCP tools or recovering from a tool failure.

## Non-negotiable rules

- Follow the user's language for questions, labels, briefs, and handoff. Preserve standard technical terms when translation would reduce clarity.
- Recommend 2–3 structure-and-style combinations with a short reason for each. Generate only the combination the user selects.
- Reuse facts already provided. Ask one question at a time and ask a maximum of five essential questions.
- Present a 5–8-line diagram brief and wait for user confirmation before creating or materially rebuilding a diagram.
- Default to one page. Suggest overview plus detail pages for a complex graph, but wait for explicit approval before splitting it.
- Use **Codex-only mode by default**: generate or edit the `.drawio` file directly, validate it locally, and do not open a browser.
- Use **preview mode** only when the user explicitly requests a live preview, opening Draw.io, visual inspection in Draw.io, or manual editor changes.
- Preserve manual edits. Refresh stale state before editing and prefer small, targeted changes.
- Save editable output under the user's current project in `diagrams/` with a descriptive slug.
- Do not overwrite an existing file. Append `-v2`, `-v3`, and so on.
- Validate the exported `.drawio` file. Attempt at most two repair loops for critical errors, then report unresolved issues honestly.
- Do not claim a preview, edit, export, or validation succeeded without tool output that proves it.

## 1. Detect the mode

Choose exactly one starting mode:

- **Create**: the user describes a new diagram in natural language or structured text.
- **Edit**: the user supplies an existing `.drawio` file or asks to continue a diagram already loaded in the session.
- **Image reference**: the user supplies a screenshot, sketch, or reference image and the host can inspect it.

If image inspection is unavailable, ask for a text description. Do not pretend to have read the image. Complex PDF and Word extraction is outside v0.1; ask the user for structured text.

## 2. Recommend before interviewing

Extract the goal, audience, entities, relationships, desired detail, and constraints already present. Score catalog entries using their signals and suitability guidance.

Offer two or three options in this compact form:

1. **Structure + style** — why it fits; likely layout; one tradeoff.
2. **Structure + style** — why it fits; likely layout; one tradeoff.
3. Optional third option only when it is genuinely distinct.

Put the best recommendation first. If no catalog entry fits, say so and propose a custom layout using the nearest family rather than fetching an online template.

## 3. Clarify adaptively

After selection, identify only missing information that would materially change the diagram. Ask one question at a time in this priority order:

1. Intended decision or message.
2. Audience and presentation context.
3. Required nodes, actors, systems, or milestones.
4. Relationships, sequence, ownership, or boundaries.
5. Detail level, page, layout, and brand constraints.

Stop early when enough information is available. Never exceed five questions. For a complete prompt, proceed directly to the brief.

## 4. Confirm the brief

Write a 5–8-line diagram brief covering:

- Goal and audience.
- Selected structure and style.
- Main content and relationships.
- Layout direction and grouping.
- Page plan.
- Language and label conventions.
- Output filename and optional exports.

Wait for the user's confirmation. Treat corrections as changes to the brief, not permission to generate until the revised brief is confirmed.

## 5. Execute the selected output mode

### Codex-only mode (default)

1. Determine a free output path under `diagrams/<descriptive-slug>.drawio`; never overwrite an existing file.
2. Build the complete Draw.io XML in the workspace with stable meaningful IDs and the selected structure and style.
3. For an existing diagram, read the current file before making the smallest targeted edit and preserve unrelated manual content.
4. Run the installed validator against the output.
5. Repair critical validation errors locally, up to two loops, then report any unresolved issue.

Do not call `start_session`, `create_new_diagram`, `load_diagram`, or any other MCP tool in this mode. Report the editable file path and validation result directly.

### Preview mode (explicit opt-in)

Enter preview mode only when the user explicitly requests a live preview, Draw.io editing, visual inspection, or a manual adjustment. Then use the MCP sequence below.

For a new diagram, use this order:

`start_session` → `create_new_diagram` → `export_diagram`

For an existing diagram, use this order:

`start_session` → `load_diagram` → `get_diagram` → `edit_diagram` → `export_diagram`

After loading, `get_diagram` is mandatory before the first edit. Call `list_pages` optionally before `get_diagram` when page selection is uncertain.

For a follow-up in an active session, call `get_diagram` first whenever node IDs or state may be stale, then call `edit_diagram` with the smallest safe changes.

Use `add_page`, `rename_page`, or `delete_page` for page operations. Never use `create_new_diagram` to add a page. Creating a new diagram replaces the document.

Build semantic groups before details, use stable meaningful IDs, keep edge labels concise, and avoid crossing connectors when a small layout change can prevent them.

## 6. Export safely

In Codex-only mode, the editable source is written directly to `diagrams/<descriptive-slug>.drawio`. In preview mode, export the editable source through MCP to the same non-overwriting path. Export PNG or SVG only when requested.

If the MCP cannot open a browser automatically, return the session URL when one is supplied. If the MCP is missing or disabled, stop and explain how to install or enable this plugin; do not fabricate output.

## 7. Validate and repair

Run:

```text
node "<skill-directory>/scripts/validate-drawio.mjs" <path-to-drawio>
```

Resolve `<skill-directory>` as the absolute skill directory that contains the loaded `SKILL.md`. Do not resolve the validator relative to the user's project because installed plugins live outside that project.

Treat malformed XML, duplicate IDs, missing references, missing geometry, invalid roots, and invalid coordinates as critical. Treat density and likely overlap as warnings unless they make the result unreadable.

For a critical result, inspect the current diagram, make targeted repairs with `edit_diagram`, re-export, and re-run validation. Stop after two repair loops. Show remaining warnings and errors in the handoff.

## 8. Handoff

Report:

- Selected structure and style.
- Page count and editable `.drawio` path.
- Preview/session status.
- Requested PNG or SVG paths.
- Validation result and unresolved warnings.
- One concise invitation for a follow-up edit.

Do not submit, publish, or upload the user's diagram elsewhere without explicit authorization.
