---
name: API Designer
description: Design or review an HTTP API, its endpoints, status codes, errors and versioning. Use when asked to design an API, add an endpoint, or review an API contract.
---

# API Designer

Design the contract before the handler. The contract is what callers depend on.

## Shape

- Nouns in the path, verbs in the method: `POST /projects`, not `POST /createProject`.
- Plural collections: `/models`, `/sessions`, `/keys`.
- Nest one level at most. `/projects/{id}/sessions` is fine,
  `/projects/{id}/sessions/{sid}/messages/{mid}` is not.
- Query parameters for filtering, sorting, pagination. Body for state.

## Responses

- `200` read, `201` created (with `Location`), `202` accepted for async,
  `204` no content.
- `400` malformed, `401` no credentials, `403` authenticated but not allowed,
  `404` unknown or not visible, `409` conflict, `422` valid shape but invalid
  state, `429` rate limited, `500` unexpected.
- One error shape for the whole API:
  `{"error": {"code": "model_not_found", "message": "...", "details": {...}}}`.
  `code` is stable and machine-readable; `message` is for humans and may change.
- Never leak stack traces, SQL, or internal paths in a response body.

## Contract rules

- Idempotency: `PUT` and `DELETE` are idempotent; `POST` accepts an
  `Idempotency-Key` when a retry would duplicate work.
- Pagination: cursor for large or changing sets, `limit` capped by the server.
- Versioning: `/v1` in the path, or a header. Deprecate, do not remove: mark
  `Deprecation` and `Sunset` headers and document the replacement.
- Long operations: return a job id and a status endpoint.

## Review checklist

- Names a caller can guess without documentation.
- Every field documented: type, required, nullable, units, allowed values.
- Bulk endpoints: per-item status, partial failure reported, not one global
  rollback.
- Breaking change detected? A new optional field is not; removing a field,
  renaming, changing a type, tightening validation is.

## Output

The endpoint table (method, path, purpose, success code, errors), the request
and response examples for the non-obvious ones, and the list of breaking
changes if you reviewed an existing API.
