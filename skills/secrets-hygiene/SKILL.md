---
name: Secrets Hygiene
description: Find, remove and prevent leaked credentials in code, logs and history. Use when asked to scan for secrets, rotate a key, or clean a repository before publishing.
---

# Secrets Hygiene

A leaked secret stays leaked. Finding it is half the job; rotation is the
other half.

## Scan

Search the working tree and the history for:

- API key prefixes: `sk-`, `sk-ant-`, `ghp_`, `gho_`, `github_pat_`,
  `xoxb-`, `xoxp-`, `AKIA`, `AIza`, `glpat-`, `npm_`, `hf_`, `r8_`
- `password`, `passwd`, `secret`, `token`, `api_key`, `private_key`
  assigned a literal that is not an env lookup
- PEM blocks: `-----BEGIN ... PRIVATE KEY-----`
- connection strings with a password: `postgres://user:pass@`
- `.env` files, `*.pem`, `*.p12`, `id_rsa`, `credentials.json`, `*.keystore`
- base64 blobs that decode to `key`/`token` text

## Remove

1. **Rotate first.** The secret is assumed compromised. Revoke it, issue a
   new one, update the deployment.
2. **Remove from the working tree.** Move it to the environment or a secret
   store; add the file to `.gitignore`.
3. **Remove from history** if the repo was pushed:
   `git filter-repo --path <file> --invert-paths` or
   `git filter-repo --replace-text` for a string. Then force-push and tell
   everyone to re-clone — the old objects are still on forks.
4. **Clean the local reflog** so `git log -g` does not keep the old blob.

## Prevent

- `.env.example` with empty values, `.env` ignored, `.gitignore` checked in.
- A pre-commit hook running the secret scanner (gitleaks, trufflehog) — and
  a CI step, because hooks are skipped with `--no-verify`.
- CI reads secrets from the platform secret store, never from the repository.
- No secrets in the client bundle, in a mobile binary, or in a desktop app
  config that ships to users.

## Rules

- Never print a secret value in your answer. Refer to it as
  `OPENROUTER_API_KEY` and show where it lives, not what it is.
- Never write a real secret into a test fixture. Use an obviously fake value.
- If you find a live credential, say so first and loudly, before the cleanup
  details.

## Output

A table of findings (file, line, kind, exposed or not), the rotation list,
and the concrete cleanup commands. Never the secret values.
