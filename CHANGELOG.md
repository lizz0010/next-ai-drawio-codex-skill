# Changelog

All notable changes to this project are documented here. The project follows a simple versioned release-note format; unreleased work stays at the top until it is included in a release.

## [0.2.0] - 2026-08-13

### Changed

- Made Codex-only diagram generation the default: Codex writes and validates `.drawio` files directly without opening a browser.
- Made the Next AI Draw.io MCP workflow opt-in for explicit live preview, visual inspection, or manual editing requests.
- Added clear English and Chinese documentation for the two output modes.
- Added repository-level agent instructions and GitHub issue/domain documentation.
- Standardized the local and CI quality gate on `npm run check`.

## [0.1.0] - 2026-08-12

### Added

- Initial unofficial community Codex plugin for guided Draw.io diagram design.
- Template recommendations across process, architecture, interaction, data modeling, ideation, organization, and planning.
- Five visual styles and bilingual catalog metadata.
- Guided clarification, brief confirmation, safe incremental editing, and non-overwriting output rules.
- Draw.io XML validation for structure, IDs, references, geometry, bounds, density, and overlap warnings.
- Optional Next AI Draw.io MCP integration for browser preview and manual editing.
- GitHub Actions coverage for Node.js 18, 20, and 24.

[0.2.0]: https://github.com/lizz0010/next-ai-drawio-codex-skill/releases/tag/v0.2.0
[0.1.0]: https://github.com/lizz0010/next-ai-drawio-codex-skill/releases/tag/v0.1.0
