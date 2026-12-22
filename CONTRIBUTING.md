# Contributing to Aurora Ridge

Thanks for your interest in Aurora Ridge. This is a small, dependency-free
browser flight game, and contributions of all sizes are welcome.

## Getting started

1. Fork the repository and clone your fork.
2. Run the game locally:

   ```sh
   node serve.ts
   # then open http://localhost:8080
   ```

   There is no build step and nothing to install — the game is plain
   TypeScript served as-is.

3. Make your change on a branch, then open a pull request against `main`.

## Reporting bugs

Please use the bug report issue template and include:

- What you expected to happen and what actually happened
- Steps to reproduce (mission, aircraft state, inputs)
- Browser and operating system
- A screenshot or short recording if the issue is visual

## Suggesting features

Use the feature request template. Describe the gameplay problem first, then
the change you have in mind, so the discussion can weigh alternatives.

## Pull requests

- Keep each PR focused on one change.
- Describe what changed and how you tested it (which missions you flew).
- Match the existing code style; avoid adding dependencies — the project
  intentionally runs with zero installs and zero assets.
- Update `CHANGELOG.md` under "Unreleased" for user-visible changes.

## Code of conduct

Be kind and constructive. Assume good faith, critique ideas rather than
people, and keep discussions on topic.
