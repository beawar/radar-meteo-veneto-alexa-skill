# Coding Standards

Use the vocabulary in `GLOSSARY.md` (Weather Report, Report Entry, Radar) in names, tests and commit messages. Respect `docs/adr/`.

## Style

- Code must pass `npm run lint` and `npm run typecheck`. TypeScript runs under `@tsconfig/strictest`, so do not weaken compiler or lint rules to get a change through.
- Format with Prettier (`npm run format`); lint-staged does this on commit.
- All user-facing text is Italian and lives in `lambda/src/i18n/localisation.ts`. Never hard-code speech in a handler.
- Do not edit `lambda/dist`: it is build output and is not tracked.

## Testing

Follow ADR 0001.

- Test behaviour through the exported Lambda `handler`: a request envelope in, a response out. Use the helpers in `lambda/src/test/` (`envelope.ts`, `invoke.ts`). Only pure functions get direct unit tests.
- The only thing faked is the network: mock `cross-fetch` and feed it the recorded XML in `lambda/src/test/fixtures/`. Do not mock internal modules, handlers or interceptors, and do not reshape production code just to make it testable.
- Expected values must come from an independent source: a literal from the fixture, the Italian strings in `localisation.ts`, or a worked example. Never recompute the expected value the way the code does.
- Name tests after the behaviour the user sees ("repeats the last thing the skill said"), not the function under test.
- Only the `it-IT` locale is supported.
- Every bug fix needs a test that fails before the fix and passes after it.
- `npm test` must pass before committing.

## Architecture

- `requests/` holds Alexa request handlers, `model/` fetches and parses ARPAV data, `view/` builds APL documents and speech, `interceptors/` holds cross-cutting behaviour. Keep new code in the matching folder.
- Handlers stay thin: they decide what to say or show and delegate fetching and formatting to `model/` and `view/`.
- Prefer small, focused changes. Do not refactor code unrelated to the issue.

## Pull request titles

This repo squash merges, so the **pull request title** becomes the commit on `master`. It must follow [Conventional Commits](https://www.conventionalcommits.org/) strictly: `type(scope): subject`, with the scope optional. Commits on a working branch are not held to this; use whatever format the prompts ask for.

- Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `style`, `build`, `chore`, `revert`, `test`, `ci`.
- Pick the type from the PR's overall effect on the shipped skill, not from the files it touches:
  - A PR that changes production code (anything that ships in `lambda/src`, excluding tests and `lambda/src/test/`) must be `feat`, `fix`, `refactor` or `perf`. It is never `test`, `ci` or `chore`, even when most of the diff is tests.
  - `test` is only for PRs that change tests, fixtures or test helpers and nothing else. `ci` is only for CI configuration (there is none yet) and Husky or lint-staged hooks.
  - If a PR mixes a behaviour change with unrelated work, split it.
- The subject is imperative, lowercase and at most 72 characters, with no trailing full stop.
- Re-check the title whenever the PR changes after it is opened. If new commits change what the PR does, for example a test-only PR that now also fixes production code, update the title before merging.
