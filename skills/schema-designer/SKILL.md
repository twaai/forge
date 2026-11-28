---
name: Schema Designer
description: Design JSON Schema, validation rules, or a typed config format. Use when asked to define a schema, validate input, or model a JSON payload.
---

# Schema Designer

A schema is a contract that runs before the code that trusts it.

## Workflow

1. **List the fields** with their real types, not the convenient ones.
2. **Decide required vs optional.** Optional means "the caller may omit it",
   which is not the same as "the value may be null". Say which one you mean.
3. **Write the rules** in order: type, then shape, then range, then semantics.
4. **Generate or write the type** from the schema so they cannot drift.
5. **Write the failing cases** first: what must be rejected.

## Rules

- `additionalProperties: false` unless the payload is explicitly open. An
  open schema silently accepts typos.
- Bound everything unbounded: `maxLength`, `maximum`, `maxItems`,
  `pattern` for formats the validator cannot check.
- Use `format` as documentation only — most validators do not enforce it.
- Use `enum` for closed sets, `oneOf`/`anyOf` with a discriminator for
  variants, never a union of loose objects.
- Numbers that are identifiers go in strings; JSON numbers are doubles.
- `$ref` into `definitions`/`$defs` for anything reused. Do not duplicate a
  shape across files.
- Validate at the boundary. Once validated, pass typed values inward; do not
  re-check the same thing three layers down.

## Error output

A validator should return a list of paths, not one boolean:

```
model: expected string, got number
models[2].id: must not be empty
```

Each error names the path, what was expected, and what arrived.

## Output

The schema (JSON Schema or the language equivalent), the matching type
definition, and the list of rejected inputs with the reason each one fails.
