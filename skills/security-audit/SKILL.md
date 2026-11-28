---
name: Security Audit
description: Audit code, configuration or infrastructure for security holes. Use when asked to review security, check for vulnerabilities, or harden an application.
---

# Security Audit

Audit the paths where untrusted input reaches a sink. Everything else is
theory.

## The pass

1. **Map the entry points.** HTTP handlers, CLI args, webhooks, file uploads,
   environment, database rows written by another service, message queues.
2. **Map the sinks.** SQL, shell, filesystem paths, template rendering,
   deserialization, HTTP client calls, logs, redirects.
3. **Trace each entry point to each reachable sink** and check the guard.

## The checklist

- **Injection** — parameterised queries, no shell string building, no
  `eval`, no path built from user input, no unsafe deserialization.
- **AuthN/AuthZ** — every handler authenticated; every object access checked
  against the owner, not only the role; default deny.
- **Secrets** — no key in the repo, in a log, in an error message, in a
  client bundle; secrets read from the environment or a secret store.
- **Transport** — TLS enforced, certificate validation on, cookies
  `HttpOnly` + `Secure` + `SameSite`, CSRF token on state-changing requests.
- **Input** — size limits, type checks, allowlists over denylists, file type
  checked by content and not by extension.
- **Output** — output encoded per context, no innerHTML with user data.
- **Crypto** — no home-made crypto, no ECB, no fast hash for passwords
  (bcrypt, scrypt, argon2), constant-time comparison for tokens.
- **Dependencies** — known CVEs, unpinned versions, install scripts.
- **Headers and config** — `X-Frame-Options`/`frame-ancestors`, `CSP`,
  `nosniff`, no `verbose` error pages, debug mode off in production.
- **Rate limits and lockout** on login, password reset, and expensive
  endpoints.

## Rules

- Report a finding only with a concrete path: where the input comes from,
  which sink it reaches, what an attacker gains.
- Rank by exploitability × impact, not by scanner severity.
- Suggest the smallest fix that closes the hole, with the code.
- Never write a working exploit against a third-party service. Use a harmless
  proof (`' OR 1=1--` in a test database).

## Output

For each finding: severity, `file:line`, the data flow in one line, the
impact in one line, and the fix as a diff. End with the items you checked
and found clean.
