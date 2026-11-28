---
name: Regex Builder
description: Build, test and read regular expressions, and fix a regex that does not match. Use when asked to write a regex, extract a pattern from text, or debug a failing match.
---

# Regex Builder

A regex you cannot explain is a regex you cannot fix.

## Workflow

1. **Pin the exact text.** The string, the exact substring, the exact
   boundaries. Ask for a sample if it is not given.
2. **Decide the level.** Full match, search, or capture. Use `^` and `$` only
   when the whole string matters.
3. **Write it in parts**, each group named or commented:
   `^(?<scheme>\w+)://(?<host>[^/:]+)(?::(?<port>\d+))?`
4. **Test it against the cases that must match and the ones that must not.**
   Include the near-misses: the empty string, one character, the longest
   valid input, a string with a newline, a unicode string.
5. **Check the engine's flavour**: JavaScript has no lookbehind in every
   runtime, Python's `re` differs from `regex`, Go's RE2 has no backreferences
   and no lookaround.

## Rules

- Prefer explicit character classes over `.`: `.` matches the newline in some
  flavours, and everything in others.
- Escape the metacharacters that are literal in your data: `. * + ? ( ) [ ] { } ^ $ | \ /`.
- Use non-greedy `*?` only when you mean "shortest match"; greedy is the
  default and often correct.
- Word boundaries `\b` are about words, not whitespace. For whitespace, use
  `\s`.
- A catastrophic backtracking pattern (nested quantifiers over the same
  characters) can hang the process. Keep it linear.
- Capture only what you need. Every group costs.

## Output

The pattern, a one-line plain-language explanation of each group, the test
cases with their expected result, and the engine it targets.
