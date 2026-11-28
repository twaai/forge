---
name: Refactor
description: Restructure existing code without changing its behaviour. Use when asked to refactor, clean up, simplify, deduplicate, extract a function, or restructure a module.
---

# Refactor

Behaviour must not move. Structure must.

## Workflow

1. **Pin the behaviour.** Identify the current observable contract: outputs,
   errors, side effects, ordering, timing, logging. If tests exist, run them
   first and keep them green throughout.
2. **Plan the target shape.** Name the new structure in one sentence
   ("one function that parses the config, one that validates it").
3. **Small steps.** One mechanical move at a time: extract, inline, rename,
   move, deduplicate. Run the tests after each step.
4. **Public surface last.** Rename internals freely; change exported names
   only with the user's agreement, and update every call site in the same step.
5. **Delete what the new shape makes unnecessary.** Dead parameters, dead
   branches, commented-out code.

## Rules

- Never mix a refactor with a behaviour change. If a fix is needed, do it in
  a separate step and say so.
- No new dependencies for a rename.
- Do not reformat untouched code; it hides the real diff.
- Keep the diff reviewable: if a file changes by more than half, the change
  is probably a rewrite, not a refactor.
- If the code is already at the target shape, say so instead of inventing work.

## Output

List the moves you made, the behaviour you pinned with tests, and the command
that proves nothing broke.
