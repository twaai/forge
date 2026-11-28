---
name: Bash Scripting
description: Write or fix a shell script: quoting, errors, arguments, portability. Use when asked to write a bash or shell script, fix a script, or make it safer and faster.
---

# Bash Scripting

A shell script is a program in a language where a typo silently deletes data.

## Shape

```bash
#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'
```

- `set -e` stops on error, `-u` on an unset variable, `pipefail` on a failed
  command inside a pipeline.
- Quote every expansion: `"$var"`, `"${array[@]}"`. Unquoted is the single
  most common cause of broken scripts.
- Prefer `$(...)` over backticks.
- Use `local` for every variable inside a function.
- Use `readonly` for constants.

## Arguments

```bash
usage() { echo "usage: $0 [--force] <file>" >&2; exit 2; }
while [[ $# -gt 0 ]]; do
  case "$1" in
    --force) force=1; shift ;;
    -h|--help) usage ;;
    --) shift; break ;;
    -*) echo "unknown option: $1" >&2; usage ;;
    *) break ;;
  esac
done
```

- Exit 0 for success, a non-zero code for failure, 2 for a usage error.
- Print errors to stderr, data to stdout.

## Robustness

- Check the input exists and is readable before using it.
- Write to a temporary file and move it into place, so a failure never leaves
  a half-written file.
- `trap` to clean up temporary files and to restore state on exit.
- Never `rm -rf` on a variable that might be empty: `rm -rf -- "$dir/"`.
- Do not parse `ls`, `grep` or `ps` output. Use `find`, `rg`, `pgrep`.
- Use `mktemp` for temporary files, not a fixed name in `/tmp`.
- Do not depend on GNU-only flags when the script must run on macOS.

## Rules

- No `eval`. No unquoted variable expansion. No `cd` without checking.
- Prefer a small, readable script over a clever one-liner chain.
- Make the script idempotent: running it twice must be safe.
- Explain what the script does in two lines at the top, then the code.

## Output

The script, `chmod +x` noted, and the commands to test it: the happy path, one
failure path, and what it prints when a dependency is missing.
