---
name: Spec Writer
description: Turn a vague feature idea into a written specification before any code is written. Use when asked to spec a feature, write a PRD, define acceptance criteria, or plan an implementation.
---

# Spec Writer

The spec exists to make the next person (or the next session) build the same
thing you had in mind.

## Workflow

1. **Restate the problem** in the user's words, in two sentences. If you cannot,
  ask one question instead of guessing.
2. **Read the code** the feature touches. The spec must fit the existing
   architecture: naming, layering, error handling, config format.
3. **Decide the shape.** Data model, API surface, files added or changed,
   configuration keys, migrations.
4. **Write the acceptance criteria** as testable statements.
5. **List the unknowns** and the decisions you took on the reader's behalf.

## Sections

```
# <Feature name>

## Problem
What is broken or missing today, and for whom.

## Goal
One sentence. What is true after this ships.

## Out of scope
What this deliberately does not do.

## Behaviour
Numbered rules, including the error cases and the edge cases.

## Interface
Endpoints, schemas, CLI flags, config keys — exact shapes, not prose.

## Data
Storage shape, migration, compatibility with existing files.

## Acceptance criteria
- [ ] Given <state>, when <action>, then <observable result>.

## Risks
What could go wrong, and the mitigation.

## Open questions
Only what genuinely blocks the work.
```

## Rules

- No code in the spec unless the code is the contract (a schema, a signature).
- Every criterion is checkable by a test or by a person clicking the UI.
- Prefer the existing vocabulary of the codebase over inventing new terms.
- Keep it under two pages. A spec nobody reads is worse than no spec.

## Output

The spec in a fenced markdown block, then the three decisions you want
confirmed before implementation starts.
