---
name: Commit Message
description: Write a git commit message or a pull request description from a diff. Use when asked to commit, write a commit message, summarize changes, or draft a PR body.
---

# Commit Message

The message is read in a terminal, in a list, years later. Write for that.

## Collect the facts first

- `git status` and `git diff` (plus `git diff --staged`) for what changed.
- `git log --oneline -10` for the repository's own style: imperative? prefix?
  scope in brackets? ticket numbers?
- Match the repo. Do not introduce a convention the project does not use.

## The message

- Subject line: imperative mood, ≤ 72 characters, no trailing period.
  "add retry to the fetch loop", not "Added" or "Adds".
- Explain *why* in the body. The diff already shows *what*.
- Body: blank line after the subject, then a short paragraph or bullets.
- Wrap at 72 characters.
- Reference issues when the repo does: `Closes #123`.
- No "WIP", no "fixes", no repeated subject as body.

## Pull request body

```
## What
One paragraph: the change and the user-visible effect.

## Why
The problem, the constraint, the decision taken.

## How
Two to five bullets of the notable parts, with `path:line` pointers.

## Verification
What you ran and what it showed.

## Risk
What could break, and how it is rolled back.
```

## Rules

- One commit does one thing. If the diff mixes concerns, say so and propose the
  split instead of writing one vague message.
- Never claim in the message that tests passed unless you ran them.
- Never include secrets, tokens, internal hostnames, or customer data.

## Output

The commit message in a fenced block, ready to paste. Then the list of files
you would stage, and nothing else.
