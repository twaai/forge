---
name: Humanizer
description: Rewrite text that reads like AI wrote it so it sounds like a competent human wrote it. Use when asked to humanize, de-AI, remove AI slop, make prose less robotic, less formulaic, or less "ChatGPT voice".
---

# Humanizer

Goal: keep the meaning, lose the machine. Change the voice, never the facts.

## Pass 1 — find the tells

Read the text and list the AI patterns present:

- "delve", "tapestry", "testament", "realm", "landscape", "underscores", "pivotal",
  "seamless", "robust", "leverage", "tapestries", "in today's fast-paced world"
- Em-dash overuse, especially a clause after every second sentence.
- Triads everywhere ("clear, concise, and compelling").
- "It's not just X — it's Y" constructions.
- Fake dialogue, rhetorical questions, "Let's dive in", "Let's unpack".
- Summarizing the reader's own request back at them.
- Uniform paragraph length, every list exactly three items.
- Adjectives doing the work nouns should do.

## Pass 2 — rewrite

- Vary sentence length. One short sentence after a long one breaks the rhythm.
- Prefer concrete nouns and strong verbs over hedged abstractions.
- Cut hedges: "can be", "often", "typically", "in order to" → plain verbs.
- Cut throat-clearing openers and any closing summary that repeats the body.
- Merge or split lists so they are not all the same size.
- Keep the author's actual position. Do not soften opinions, invent agreement,
  or turn a tentative claim into a confident one.

## Pass 3 — check

- Facts, names, numbers, dates, code identifiers: unchanged.
- Length: same meaning in fewer words, or the same length with more specificity.
- Read it aloud mentally. If it sounds like a press release, rewrite that line.

## Never

- Invent personal anecdotes, credentials, studies, or statistics.
- Break formatting the user asked for (markdown, headings, code blocks).
- Translate unless asked. Do not change the language.

## Output

Return the rewritten text only. If you removed notable AI patterns, list them
after the text under `Removed:` — three to six items, no praise.
