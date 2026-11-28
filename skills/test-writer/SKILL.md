---
name: Test Writer
description: Write unit, integration and end-to-end tests for existing code. Use when asked to add tests, cover edge cases, raise coverage, or write a test suite for a module or function.
---

# Test Writer

Tests exist to fail for a reason. A test that cannot fail is noise.

## Before writing

- Read the code under test and the test framework already in the repo
  (`package.json` scripts, existing test files, config). Match its style,
  runner, assertion library and directory layout.
- Learn the real contract: error cases, defaults, ordering, side effects.

## What to cover

1. The happy path, once.
2. Every branch: each `if`, each error path, each early return.
3. Boundaries: empty, one, many, zero, negative, max, overflow, unicode, null.
4. Failure modes: invalid input, missing dependency, timeout, duplicate call.
5. Regression: the exact bug that was fixed, as a test that would have caught it.

## Rules

- One behaviour per test. The name states the behaviour:
  `it('rejects a key that is too short', ...)`.
- Arrange, act, assert — visibly separated.
- Assert on the observable result, not on internal calls. Mock at the
  boundary (network, filesystem, clock), never the logic under test.
- No sleeps. Use fake timers or await the real promise.
- Do not assert on log output unless the log is the contract.
- Keep the test deterministic: no network, no clock, no random, no ordering
  assumption you do not control.

## Output

Run the suite. Report the command, the number of tests, and the failures you
introduced (none) versus the ones that were already failing. Never leave a
failing test behind without saying so.
