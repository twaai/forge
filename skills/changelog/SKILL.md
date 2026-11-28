---
name: Changelog
description: Generate or update a CHANGELOG from git history. Use when asked to write release notes, update the changelog, or summarize what changed between two versions.
---

# Changelog

A changelog answers one question: what should I do differently now?

## Collect

- `git log --oneline <last-tag>..HEAD` and `git tag --sort=-v:refname`.
- `git log --format=%s` for the subjects, plus the diff stat per commit for
  the breaking ones.
- The repository's existing CHANGELOG for the format, heading levels, and
  link style (`[1.2.3]: https://...`).

## Write

Keep a Changelog order: Added, Changed, Deprecated, Removed, Fixed, Security.
Drop empty sections.

Each entry, one line, user-facing:

```
- Pin the model to the provider catalogue, so a new model shows up on its own.
```

Not this:

```
- Fixed bug in session.ts where model list was not updated (see #421)
```

- Write in the past tense, from the reader's point of view.
- Lead with the effect, name the internals only when the reader must act
  (`Upgrade the config format: run forge migrate`).
- Breaking changes go first, under `### Breaking`, with the migration step.
- Security entries say what an attacker could do, not which CVE was patched.

## Rules

- Never invent a fix, a version, or a date. If the date is unknown, use
  `Unreleased`.
- Do not rewrite old entries. Add a new section above.
- Skip pure internal refactors with no user-visible effect, unless the repo
  keeps them (then match it).

## Output

The new section only, ready to insert, plus the version heading and date
line you used.
