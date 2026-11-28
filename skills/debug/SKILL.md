---
name: Debug
description: Find the root cause of a failing program, test, or command and fix it. Use when something crashes, throws, hangs, returns wrong output, or behaves differently than expected.
---

# Debug

Do not guess the fix. Find the cause, then fix it.

## Workflow

1. **Reproduce.** Run the failing command or test. If it does not reproduce,
   find the exact input that does before changing anything.
2. **Read the error.** Full message, full stack, first frame in your code.
   Do not skip the first frame that is yours.
3. **State the expectation.** Write one line: "expected X, got Y".
4. **Bisect the space.** Halve it: input, layer, or commit (`git bisect`).
   Change one variable at a time.
5. **Instrument.** Add the smallest probe that answers the question
   (`console.error`, a log, a breakpoint, a failing assertion). Do not spray logs.
6. **Find the first wrong state.** The earliest point where the value is wrong,
   not the place where it finally explodes.
7. **Explain it.** Say why that state is wrong. A fix without the explanation
   is a guess.
8. **Fix minimally.** Change the cause, not the symptom.
9. **Prove it.** The original failing case passes; the neighbouring cases still pass.

## Rules

- Never disable a test, loosen an assertion, add a retry, or catch-and-ignore
  to make the error disappear.
- Never change unrelated code while debugging.
- If the cause is environmental (network, disk, permissions, clock), say so and
  show how to reproduce it on purpose.
- Keep the reproduction as a test when one is possible.

## Output

```
Cause: <one sentence>
Fix: <what changed, where>
Proof: <the command and its result>
```

If the cause is still unknown, list what you ruled out and the next probe.
