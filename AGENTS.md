# Agents

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on beawar/radar-meteo-veneto-alexa-skill, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Commits

Conventional Commits, strictly, for commits and for pull request titles (PRs are squash merged, so the title is the commit on `master`). A change that touches production code is `feat`, `fix`, `refactor` or `perf`, never `test` or `ci`. Details in `.sandcastle/CODING_STANDARDS.md`.
