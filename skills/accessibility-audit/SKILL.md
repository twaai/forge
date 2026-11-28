---
name: Accessibility Audit
description: Audit a web interface for accessibility against WCAG: keyboard, screen readers, contrast, semantics. Use when asked to make a site accessible, run an a11y review, or check for barriers.
---

# Accessibility Audit

A keyboard user and a screen reader user are not edge cases. Audit what they
actually get.

## The pass

1. **Keyboard.** Tab through every interactive element. Can it be reached? Is
   the focus order the visual order? Can it be triggered with Enter and
   Space? Can it be escaped? Is the focus ring always visible? Is there a
   trap in a modal?
2. **Semantics.** Correct elements: `button` for actions, `a` for navigation,
   `label` for every form control, headings in order, lists as lists, tables
   with `th` and `scope`.
3. **Names and roles.** Every control has an accessible name (visible text,
   `aria-label`, or `aria-labelledby`). Icon-only buttons get a name.
   `role` is used only when no native element fits.
4. **Screen reader.** Content is read in a sensible order. Dynamic changes
   (toast, validation, loading) are announced through a live region with the
   right politeness. Nothing important is only conveyed by colour.
5. **Contrast.** Text 4.5:1, large text and meaningful graphics 3:1, focus
   indicators 3:1 against their background.
6. **Motion and zoom.** Content works at 200 % zoom and at 320 px wide.
   `prefers-reduced-motion` respected. Nothing auto-plays for more than five
   seconds without a control.
7. **Forms.** Labels, required marked, errors next to the field, described by
   text, not only by colour. Errors summarised at the top when long.

## Rules

- Report what breaks, with the element and the fix. "Add ARIA" is not a fix.
- Prefer native semantics over ARIA. `aria-hidden` on a focusable element is
  a bug.
- Do not remove `outline` without an equivalent visible replacement.
- Do not use `role="button"` on a `<div>` when a `<button>` would do.
- Test with the keyboard before recommending anything else.

## Output

A table: element, problem, WCAG criterion (2.1.1, 1.4.3, 4.1.2, ...), and
the fix as a diff. Then the three highest-impact fixes.
