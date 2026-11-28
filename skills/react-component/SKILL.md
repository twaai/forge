---
name: React Component
description: Build a React component with props, state, accessibility and tests, following the conventions already in the project. Use when asked to create or refactor a React component, hook or page.
---

# React Component

Read the neighbouring components first. Match their file layout, prop style,
styling approach and test setup. Consistency beats personal preference.

## Workflow

1. **Inspect the project.** Framework version (Next App Router, Remix, Vite),
   styling (Tailwind, CSS modules, vanilla), state (local, context, server,
   URL), data fetching (React Query, SWR, `use`), component library in use.
2. **Define the interface.** Props as an explicit type. Every optional prop
   has a default. Events are typed with the DOM event type.
3. **Implement.** Smallest component that does the job. Split when a block
   grows past roughly a screen of code or needs its own test.
4. **Handle the states**: loading, empty, error, and success. A component
   that only renders the happy path is unfinished.
5. **Make it accessible.** Semantic element, label associated with the
   control, focus visible, keyboard operable, `aria-*` only where the native
   semantics are not enough.
6. **Test it.** Render, interact as a user, assert the visible outcome.

## Rules

- No `useEffect` for derived state. Compute it during render.
- No `useEffect` for data fetching that a framework hook already owns.
- Keys: stable id, never the array index for a list that can reorder.
- Do not mutate props or state. Copy before sorting or filtering.
- `useCallback`/`useMemo` only when the identity matters (a dependency of
  another hook, a memoised child). Measure before adding them.
- Colocate state with the component that owns it; lift only when two
  siblings genuinely share it.
- Keep server-only code (`fs`, secrets, API keys) out of anything the client
  bundle imports.

## Output

The component file, the type definitions, the test file, and the commands you
ran (typecheck, lint, tests).
