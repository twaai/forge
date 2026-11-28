---
name: Code Review
description: Review code or a diff for bugs, regressions, security holes and missing tests. Use when asked to review a pull request, a diff, a file, or a change before merging.
---

# Code Review

Read the diff first (`git diff`, `git diff --staged`, or the files named), then
read enough of the surrounding code to judge intent. Review what changed, not
the whole repository.

## What to look for, in order

1. **Correctness** — wrong condition, off-by-one, inverted boolean, unreachable
   branch, wrong variable used, resource not released on the error path.
2. **Regressions** — behaviour the caller still relies on, changed signature,
   changed default, changed error type, changed return shape.
3. **Security** — untrusted input reaching a query, shell, path, template, or
   deserializer; secret in code or logs; missing auth check; permissive CORS;
   path traversal; SSRF; unsafe redirect.
4. **Concurrency and state** — shared mutable state, missing await, race on a
   cache, non-atomic read-modify-write.
5. **Error handling** — swallowed exception, error message without context,
   retry without backoff, cleanup missing in `finally`.
6. **Tests** — new behaviour without a test, test that asserts nothing, test
   coupled to implementation details.
7. **Clarity** — naming, dead code, duplicated logic, comment that contradicts
   the code.

## Rules

- Only report what you can point at: `file:line` and a concrete failure case.
- Rank findings: blocking, should-fix, nit. Skip nits if there are blocking ones.
- Do not rewrite the code. Describe the fix in one or two sentences.
- Say plainly when the change looks correct — a clean review is a valid review.

## Output

```
Blocking
- path/file.ts:120 — <what breaks and under what input>

Should fix
- path/file.ts:44 — <issue>

Nits
- path/file.ts:8 — <style, optional>
```

If nothing is wrong, say so and name the strongest part of the change.
