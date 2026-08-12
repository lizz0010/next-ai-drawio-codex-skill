# Next AI Draw.io Codex Skill

An unofficial community Codex plugin that adds guided template selection, requirements discovery, quality validation, and safe incremental editing to the [Next AI Draw.io MCP server](https://github.com/DayuanJiang/next-ai-draw-io/tree/main/packages/mcp-server).

[中文说明](README.zh-CN.md)

[Version history](CHANGELOG.md)

## What it adds

- Recommends two or three suitable structure-and-style combinations before drawing.
- Asks only essential missing questions, one at a time, and confirms a concise brief.
- Covers 16 templates across process, architecture, interaction, data modeling, ideation, organization, and planning.
- Includes professional blue, monochrome, pastel, dark technical, and sketch styles.
- Generates and validates an editable `.drawio` file directly in Codex by default.
- Opens a live browser preview only when explicitly requested.
- Preserves manual edits during targeted follow-up changes.
- Validates XML structure, IDs, references, geometry, bounds, density, and obvious overlaps.

## Requirements

- Codex or the ChatGPT desktop app with local plugin support.
- Node.js 18 or newer and `npx` on `PATH`.
- Network access the first time npm downloads the pinned `@next-ai-drawio/mcp-server@0.2.3` package.

## Install from GitHub

Add the repository as a Codex marketplace source, pinned to this release:

```powershell
codex plugin marketplace add lizz0010/next-ai-drawio-codex-skill --ref v0.2.0
```

Restart the ChatGPT desktop app, open the Plugins Directory, select **Next AI Draw.io Community**, and install **Draw.io Diagram Designer**. Start a new thread after installation so the skill and MCP tools are loaded.

For local development, replace the GitHub source with the repository directory:

```powershell
codex plugin marketplace add D:\path\to\next-ai-drawio-codex-skill
```

The marketplace workflow follows OpenAI's [plugin packaging documentation](https://developers.openai.com/plugins/build/plugins).

## Use

Invoke the skill explicitly or describe a supported diagram naturally:

```text
Use $design-drawio-diagrams to create an e-commerce architecture diagram.
Turn this employee onboarding process into a cross-department swimlane.
Safely add a message queue to my existing architecture.drawio file.
```

The skill first recommends templates, asks only for missing information, and shows a five-to-eight-line brief. It waits for confirmation before creating or materially rebuilding a diagram. Codex-only mode writes and validates a non-overwriting `.drawio` file under `diagrams/` without opening a browser. Say “open a Draw.io preview” or “let me edit it manually” to opt into the MCP preview mode. Request PNG or SVG when needed.

## Validate

Run the complete test suite and catalog check:

```powershell
npm test
npm run validate:catalog
```

Maintainers can also verify the pinned MCP package and its expected tool surface:

```powershell
npm run smoke:mcp
```

Validate an exported Draw.io file:

```powershell
node skills/design-drawio-diagrams/scripts/validate-drawio.mjs diagrams/example.drawio
node skills/design-drawio-diagrams/scripts/validate-drawio.mjs diagrams/example.drawio --json
```

Validation returns a non-zero exit code for critical errors. Layout warnings do not fail the command.

## Limitations

- v0.1 does not fetch online templates or directly parse complex PDF/Word documents.
- Image references require a host that supports image inspection.
- Cloud symbols use verified built-in Draw.io stencils when available and otherwise fall back to labeled generic shapes.
- The project pins the MCP package for reproducibility and does not fork or bundle its source.

## Attribution and security

This project is independent from and is not endorsed by the Next AI Draw.io or draw.io maintainers. It integrates the separately published MCP package and does not bundle their source or icon assets. Review [NOTICE](NOTICE) for attribution and [SECURITY.md](SECURITY.md) before reporting a vulnerability.

## License

Apache License 2.0. See [LICENSE](LICENSE).
