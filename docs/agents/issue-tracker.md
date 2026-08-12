# Issue tracker: GitHub

Issues and specs for this repository live as GitHub Issues. Use the `gh` CLI for issue operations.

## Conventions

- Create an issue with `gh issue create --title "..." --body "..."`.
- Read an issue with `gh issue view <number> --comments`.
- List issues with `gh issue list --state open` and apply explicit label or state filters.
- Comment, label, or close issues with the corresponding `gh issue` command.
- Infer the repository from the current GitHub remote; do not assume a different repository.

## Pull requests as a triage surface

PRs are not treated as a separate request surface for triage by default.

## When a skill refers to publishing or fetching work

- “Publish to the issue tracker” means create a GitHub issue.
- “Fetch the relevant ticket” means read it with `gh issue view <number> --comments`.
