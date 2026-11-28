---
name: Internationalization
description: Prepare an application for multiple languages: extract strings, format dates and numbers, and handle right-to-left text. Use when asked to translate a UI, add i18n, or externalize hardcoded text.
---

# Internationalization

Translate meaning, not words. The string table is the contract between the
code and the translators.

## Workflow

1. **Inventory the strings.** UI text, error messages, dates, numbers,
   plurals, emails, logs, and the strings embedded in the database.
2. **Choose the mechanism already in the project.** If there is one, use it.
   Otherwise pick a library the stack supports and keep the key namespace
   flat and meaningful.
3. **Extract.** Key by meaning, not by position:
   `checkout.button.pay` not `button1`. The English text is the fallback, not
   the key.
4. **Handle the hard parts**: plurals, gender, date and number formats,
   relative time, currency, RTL, text expansion (German is ~35 % longer than
   English — no fixed-width buttons).
5. **Never concatenate sentences.** Build them from parts so the order can
   change per language.
6. **Keep the layout locale-independent**: dates and numbers formatted by the
   locale, not by string surgery.

## Rules

- No user-facing string hardcoded in a component after the extraction.
- No translated string used as a key, and no key that contains the English
  text.
- ICU-style placeholders for plurals and gender, not `if (count === 1)`.
- Dates and numbers through `Intl.DateTimeFormat`, `Intl.NumberFormat`,
  `Intl.RelativeTimeFormat`. Never `toLocaleString()` with no locale.
- Translate error messages, but keep error codes machine-readable.
- Set `lang` on the document, and `dir="rtl"` when the locale needs it.
- Log messages and analytics stay in English: they are for the team, not the user.

## Output

The extraction diff, the string table for one locale, and the list of strings
that need a translator because they depend on context.
