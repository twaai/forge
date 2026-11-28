---
name: Git Bisect
description: Find the commit that introduced a bug or regression with git bisect. Use when something worked yesterday and does not today, or when a regression has no known cause.
---

# Git Bisect

Binary search the history instead of reading every commit.

## Workflow

1. **Write the reproduction.** A command that exits 0 when the bug is absent
   and non-zero when it is present. A test is best; a script that greps the
   output is acceptable. Manual inspection does not bisect.
2. **Find the good commit.** The last one where the bug did not exist.
   `git log --oneline -- <path>` helps. Verify it: run the reproduction.
3. **Find the bad commit.** The current state, or the commit where it was
   first reported. Verify it too.
4. **Bisect**:
   ```
   git bisect start
   git bisect bad
   git bisect good <sha>
   git bisect run ./repro.sh
   ```
   `git bisect run` drives the search automatically. Exit code 0 means good,
   1 to 127 means bad, 125 means "skip this commit".
5. **Report the commit**: `git bisect log` shows the whole path.
6. **Reset**: `git bisect reset`.

## Rules

- Keep the working tree clean before starting: commit or stash.
- If the bug depends on the environment, the reproduction must include the
  environment (database, fixtures, config) or every result is noise.
- If the bug is not bisectable (it depends on several commits, or on the
  merge order), say so and use `git log -S`/`-G` to find the change that
  introduced the string or the code.
- Read the diff of the guilty commit before proposing a fix.
- Never rewrite history because of a bisect.

## Output

The guilty commit with its hash and subject, the diff that introduced the
behaviour, and the reproduction command with its exit codes.
