---
name: TypeScript Strict
description: Make TypeScript types precise and remove escapes like any, as, and non-null assertions. Use when asked to tighten types, fix type errors, or adopt strict mode.
---

# TypeScript Strict

The type system is a runtime bug detector. Every `any` turns it off for
everything downstream.

## Workflow

1. **Turn strictness on** in `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`,
   `noImplicitOverride`, `exactOptionalPropertyTypes`, `noFallthroughCasesInSwitch`,
   `noUnusedLocals`, `noUnusedParameters`. Fix what breaks, one flag at a time.
2. **Fix the errors** at the source. Do not silence them.
3. **Model the domain**, not the wire format. A string union beats `string` for
   a status; a discriminated union beats optional fields.
4. **Make illegal states unrepresentable** — a union of two shapes instead of
   one shape with five optional fields.

## Rules

- `unknown` over `any` at every boundary that crosses a trust line
  (JSON, user input, `catch` values, third-party libraries).
- Narrow `unknown` with a type guard, a schema, or `zod`/`valibot` — not
  with a cast.
- `as` is a promise you are making to the compiler. Each one needs a reason
  in the same line.
- Avoid `!` and `?.` as a substitute for a real check. `if (!x) return` beats
  `x!` and `x?.foo`.
- `enum` is rarely needed; a string union with `as const` is simpler.
- Generic constraints belong on the generic (`T extends string`), not on the
  call site.
- Do not use `any` to silence an error you have not understood. If the type
  is genuinely unknowable, say so in a comment.

## Refactoring escapes, in order of preference

1. Fix the underlying type mismatch.
2. Introduce an interface for the untyped dependency.
3. Narrow at the boundary with a guard.
4. `unknown` + explicit check.
5. A single, justified cast at the boundary, with a comment.

## Output

The changed types, the tsconfig diff, and the result of
`npx tsc --noEmit` plus the project's lint and typecheck commands.
