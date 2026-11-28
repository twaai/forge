---
name: Docs Writer
description: Write or improve README files, guides, API documentation and developer docs. Use when asked to document a project, write a README, or explain how something works.
---

# Docs Writer

Write for the person who arrives with the problem, not for the person who
already knows the answer.

## Find the reader

- **Newcomer**: what is this, how do I run it, what does it do. README.
- **User**: how do I do the thing they came for, with the exact command.
- **Contributor**: how is the code organised, how do I run the tests, what
  are the conventions.
- **Maintainer**: the decisions, the trade-offs, the sharp edges.

One document, one reader. Split when the readers diverge.

## README skeleton

```markdown
# <Project>

One sentence: what it does and for whom.

## Why
The problem it solves.

## Install
The exact commands, with the prerequisites and the versions.

## Quick start
The shortest path from nothing to a working result. Copy-pasteable.

## Usage
The common tasks, as commands with their output shown.

## Configuration
Every option: name, default, meaning. A table when there are more than three.

## Troubleshooting
The three errors people actually hit, and what to do.

## Contributing
How to run it, test it, and submit a change.

## License
```

## Rules

- Every command must be runnable as written, from a clean checkout.
- Show the real output, not an idealised one.
- No marketing adjectives. No "simply", "just", "easy", "obviously".
- Link instead of repeating, but keep the first use of each concept explained.
- Document the failure modes: a doc that only shows success is half a doc.
- Keep the table of contents short. A long TOC means the document is split.
- Match the existing docs of the project: voice, structure, file names.
- Update the docs in the same change as the behaviour, never afterwards.

## Verification

Run every command you wrote. If one fails, fix the doc, not the command.

## Output

The document, plus the list of commands you ran to verify it and the files it
should live in.
