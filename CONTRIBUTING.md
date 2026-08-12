# Contributing

Thanks for helping improve this unofficial community project.

## Before opening a pull request

1. Open an issue for a new template family, workflow change, or behavior change.
2. Create a focused branch from `main`.
3. Keep user-facing workflow rules in `SKILL.md` and detailed knowledge in `references/`.
4. Add or update a failing test before implementing behavior.
5. Run:

```text
npm test
npm run validate:catalog
```

For a release candidate on Windows, run `npm run smoke:mcp` and `npm run e2e:mcp`. The E2E command opens the live preview and writes ignored test artifacts under `diagrams/`.

## Adding a template

Add the entry to `references/catalog.json` rather than hardcoding it in `SKILL.md`. Every template needs:

- A unique kebab-case ID and one of the seven supported families.
- English and Simplified Chinese names, descriptions, and matching signals.
- Layout guidance, a default style, and at least two compatible styles.
- At least two question hints.
- A local structure guide path.

Do not add runtime template downloads or bundle cloud-provider artwork. Use verified Draw.io stencil identifiers with generic-shape fallback guidance.

## Pull requests

Describe the user problem, the chosen behavior, the red/green test evidence, and any manual Draw.io checks. Keep unrelated formatting or refactoring out of the same pull request.

By submitting a contribution, you agree that it is licensed under Apache-2.0.
