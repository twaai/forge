---
name: CI Pipeline
description: Write or repair a CI workflow: build, test, lint and release on GitHub Actions or another runner. Use when asked to set up CI, fix a failing pipeline, or speed up a slow build.
---

# CI Pipeline

A pipeline exists to catch the mistake before a human does. Every step must
fail the build when it should.

## Workflow

1. **Read the project first**: how it installs, how it builds, how it tests,
   how it lints, what the runtime is. The CI must call the same scripts the
   developer runs locally (`npm test`, not a bespoke command).
2. **Trigger**: push to the main branch, pull request, tag, manual dispatch.
   Path filters to skip irrelevant builds.
3. **Stages**: install with the lockfile (`npm ci`), typecheck, lint, test,
   build, then package.
4. **Matrix** over the versions that must keep working, and over the OS only
   when the project really is cross-platform.
5. **Caching**: the package manager cache, the build cache. Key it on the
   lockfile hash, not on the branch.
6. **Secrets** from the repository or organisation secrets, never in the
   workflow file. Scope them to the narrowest job.

## Rules

- Pin actions to a version or a SHA, not `@main`.
- Use `concurrency` to cancel superseded runs on the same branch.
- Fail fast: the first failing step stops the job.
- Upload the build artefacts (coverage reports, screenshots) on failure.
- Keep the workflow readable: name the steps after what they check.
- Set `permissions:` at the job level and grant the minimum.
- Secrets are not exposed to workflows triggered by a pull request from a fork.

## Speed

- Cache the dependency directory and the build output.
- Split long jobs into a matrix.
- Run the fast checks (typecheck, lint) in parallel with the slow ones (test).
- Avoid `npm install` when `npm ci` is available: it is reproducible.

## Output

The workflow file, a short explanation of each job, and what a failing build
looks like for the developer who pushed it.
