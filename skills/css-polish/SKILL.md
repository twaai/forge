---
name: CSS Polish
description: Improve a web interface visually and responsively: spacing, hierarchy, states and dark mode. Use when asked to polish UI, fix layout, make a design consistent, or improve responsiveness.
---

# CSS Polish

Polish is hierarchy and rhythm, not decoration.

## Workflow

1. **Read the design tokens first.** The CSS variables, the spacing scale, the
   radii, the shadows, the type scale. Use them; do not invent a new hex.
2. **Look at the real screens.** Empty, one row, many rows, longest text,
   error, loading, hover, focus, disabled, selected.
3. **Fix the structure** before the pixels:
   - spacing on a consistent scale, not ad-hoc margins
   - alignment: everything on the same left edge, numbers tabular
   - hierarchy: one clear primary action per view
   - density: line height and row height that match the content type
4. **Then the details**: borders over shadows, subtle transitions
   (120–180 ms), `:focus-visible` rings, hover states that do not move layout.
5. **Check the edges**: long strings, empty states, 320 px wide, 200 % zoom,
   reduced motion, dark mode.

## Rules

- Responsive by default: fluid width, `clamp()` for type, wrapping text.
- Never fix a layout with a hard-coded pixel height that fights the content.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- Contrast: body text at least 4.5:1, large text and icons 3:1.
- Do not remove focus outlines. If the default is ugly, restyle it.
- Keep specificity flat: prefer one class over nested selectors.
- No `!important` except to override a third-party sheet you cannot change.
- Animate `transform` and `opacity`, not `width`, `height` or `top`.

## Output

The changed CSS, the list of states you verified, and any remaining rough
edges. Mention what you deliberately left alone.
