# Puli standards

This repository owns a local copy of the Puli agent standards under `.puli/`. The copy is intentionally repo-local so agents can inspect, adapt, and ratchet strictness without depending on a published package.

The active ESLint entrypoint is `eslint.config.mjs`, which composes the Puli React profile with package-specific rules because `@mikuexe/annotator-react` is a publishable React library.

CI uses reviewdog-first feedback for private/personal-repo compatibility:

- ESLint emits SARIF and reviewdog posts inline PR comments on changed lines.
- Fallow emits SARIF and reviewdog posts structural findings on changed lines.
- GitHub Code Scanning upload is intentionally omitted; it can require a paid GitHub Code Security plan for private personal repositories.
- React Doctor runs through its own pinned GitHub Action for React PR feedback.

When updating the copied standards, prefer narrow project overrides in `.puli/policies/project-overrides.mjs` over broad global disables. Keep package checks (`publint` and `attw`) enabled because this repo publishes an npm package.

## Package checks

`package:check` gates on `publint`. The `attw:check` script is removed: `@arethetypeswrong/cli` 0.16.4 crashes on this package's tarball with `Cannot read properties of undefined (reading 'filename')`, with or without `--entrypoints`. Add an `attw` gate when a newer release of the tool reads the tarball.
