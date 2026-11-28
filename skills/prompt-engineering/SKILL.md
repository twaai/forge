---
name: Prompt Engineering
description: Write, debug and tighten prompts for an LLM. Use when asked to improve a prompt, reduce hallucination, structure a system prompt, or make model output predictable.
---

# Prompt Engineering

A prompt is a specification. Vague in, variable out.

## Anatomy

```
Role and goal      — who the model is and what it must achieve.
Inputs             — the data, delimited and labelled.
Context            — what it already knows, and what it must not assume.
Rules              — the constraints, numbered, with the priority order.
Output contract    — the exact shape it must produce.
Examples           — one or two, showing the edges, not ten showing the middle.
```

## Rules

- Put the hardest requirement where the model will not miss it: the top for
  the role, the bottom for the output contract.
- Number the rules and state the priority when they conflict.
- Ask for the output shape explicitly, or parse prose that was never meant
  to be parsed.
- Give one worked example instead of three abstract rules.
- Say what to do when the input is missing or ambiguous: ask one question,
  or proceed with a stated assumption. Never leave it implicit.
- Constrain the search space: "answer only from the provided document",
  "cite the section you used".
- Negative instructions ("never mention X") are weak. Positive framing
  ("answer only about Y") works better.
- Keep it short. Every irrelevant paragraph dilutes the relevant one.

## Debugging bad output

| Symptom | Usual cause |
| --- | --- |
| Ignores half the prompt | Too long, no priority |
| Hallucinates details | No source constraint, no "say unknown" rule |
| Wrong format | Output contract missing or too vague |
| Repeats the question | The task was not stated as an instruction |
| Too generic | No example of the wanted specificity |

## Verification

Test the prompt against a handful of realistic inputs, including the one it
is bad at. Change one thing at a time and keep the version that improved the
worst case.

## Output

The improved prompt, the changes you made and why, and the test inputs you
used to check it.
