# Shared diagram specification

The renderer consumes a JSON object with `schemaVersion: 1`, `slug`, `title`, `description`, `structure`, `style`, and one or more `pages`.

Each page has `id`, `name`, numeric `width` and `height`, plus:

- `groups`: `{ id, label, x, y, width, height }` for swimlanes or semantic regions.
- `nodes`: `{ id, label, x, y, width, height, shape?, groupId?, fill?, stroke? }`. Shapes include `rect`, `rounded`, `ellipse`, `diamond`, and `database`.
- `edges`: `{ id, source, target, label?, points? }`. `source` and `target` refer to node IDs; optional points provide a routed path.

`structure.id` and `style.id` are semantic selectors. Candidate sets must contain exactly three specs with three distinct structure IDs and three distinct style IDs. The same spec is passed to SVG and Draw.io renderers so labels, nodes, edges, groups, and page bounds cannot drift between the preview and editable file.
