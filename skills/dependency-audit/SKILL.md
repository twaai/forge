---
name: Dependency Audit
description: Review project dependencies for vulnerabilities, duplication and upgrade risk. Use when asked to audit dependencies, upgrade packages, reduce bundle size, or check for CVEs.
---

# Dependency Audit

Read the manifest first, then the lockfile, then the advisories.

## Workflow

1. **Inventory.** `package.json`, `package-lock.json` / `pnpm-lock.yaml` /
   `Cargo.lock` / `requirements.txt` / `go.sum`. List direct dependencies with
   their pinned version and why they are there.
2. **Vulnerabilities.** `npm audit`, `pip-audit`, `cargo audit`,
   `govulncheck`, or the platform's scanner. For each advisory: affected
   range, fixed version, and whether the vulnerable code path is reachable
   here.
3. **Health.** For each direct dependency: last release, open issue volume,
   maintainer count, licence, transitive dependency count, install scripts.
4. **Overlap.** Two libraries doing the same job is a finding: pick one.
5. **Size and reach.** For a browser bundle, the compressed cost of each
   dependency and the cost of what it pulls in.
6. **Plan the upgrade.** Group by risk: patch bumps (safe), minor (read the
   changelog), major (needs code changes).

## Rules

- Never run a blind `npm update` on a project you do not understand. Upgrade
  one dependency family at a time and run the tests between.
- A CVE in an unreachable code path is not an emergency; say so instead of
  alarm. A vulnerable transitive dev dependency used only in CI is a different
  risk than one in the shipped bundle.
- Check the licence: MIT/Apache/BSD/ISC are fine; GPL/AGPL need a decision.
- Do not add a dependency to do something five lines can do.
- Do not remove a dependency you have not verified is unused — search the
  code and the config for its usage, including dynamic imports.

## Output

```
Critical  pkg-name 1.2.3 -> 1.4.1  path: src/x.ts  fix: upgrade
High      ...
Low       ...

Unnecessary: lodash (only debounce used -> use a 12-line helper)
Licenses to review: ...
```

Then the exact commands to apply, in the order you would run them.
