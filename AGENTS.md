# Agents

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on beawar/radar-meteo-veneto-alexa-skill, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Pull request titles

PRs are squash merged, so the title is the commit on `master`. It must be a strict Conventional Commit, and a PR that touches production code is `feat`, `fix`, `refactor` or `perf`, never `test` or `ci`. Re-check the title whenever the PR is updated. Commits on a working branch are not held to this. Details in `.sandcastle/CODING_STANDARDS.md`.
