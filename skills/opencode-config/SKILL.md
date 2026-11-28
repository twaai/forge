---
name: Opencode Config
description: Configure opencode itself: opencode.json, agents, commands, skills, plugins, MCP servers, permissions and models. Use when asked to set up opencode, add an agent or command, connect an MCP server, or debug the config.
---

# Opencode Config

opencode validates its config strictly and refuses to start on a bad field.
Validate before writing.

## Where things live

| Scope | Path |
| --- | --- |
| Global config | `~/.config/opencode/opencode.json` or `.jsonc` |
| Project config | `./opencode.json`, `./opencode.jsonc`, `.opencode/opencode.json` |
| Global skills | `~/.config/opencode/skills/<id>/SKILL.md` |
| Project skills | `.opencode/skills/<id>/SKILL.md` |
| Agents | `.opencode/agent/<name>.md` or `~/.config/opencode/agent(s)/<name>.md` |
| Commands | `.opencode/command/<name>.md` |
| Plugins | `.opencode/plugin/*.ts` or a `plugins` entry in the config |

Global and project configs are deep-merged; project wins.

## Skills

- One folder per skill, containing a file named exactly `SKILL.md`.
- Frontmatter: `name` (display label) and `description` (what it does and when
  the model should load it). The ID is the path, lowercase kebab-case.
- `metadata.opencode/autoinvoke: false` keeps a skill loadable by name but
  hides it from automatic selection.
- Extra sources: `"skills": ["./team-skills", "https://example.com/skills/"]`.
  A URL source is a catalog with an `index.json` listing the files to fetch.

## Agents

- File form for anything real. Frontmatter: `description`, `mode`
  (`primary`, `subagent`, `all`), `model`, `permission`, `temperature`.
- The body of the file is the prompt. Do not also put `prompt:` in the
  frontmatter.
- `default_agent` must be a non-hidden primary agent.
- Permissions are per agent and override the top level.

## Commands

- `.opencode/command/<name>.md`; the body is the template, `$ARGUMENTS` is
  what the user typed. `description` and `agent` are optional frontmatter.

## Plugins

- A module exporting a function that returns hooks, or an object with a `tool`
  key for a custom tool. Auto-discovered from `.opencode/plugin/`.
- `config(cfg)` lets a plugin adjust the merged config at load time.

## MCP

- `mcp.servers.<name>` with `type: "local"` (a `command` array) or
  `type: "remote"` (a `url`, optional `headers`). `type` is required.
- Environment variables for local servers; `{env:VAR}` for remote headers.

## Rules

- Validate against `https://opencode.ai/config.json` before saving. Unknown
  top-level keys are rejected and opencode will not start.
- Keep `"$schema": "https://opencode.ai/config.json"` in the config file.
- Prefer files over a giant inline config.
- After any change, tell the user to quit and restart opencode: the config is
  read once at startup.
- If the config is broken and opencode will not start, use the escape
  hatches: `OPENCODE_DISABLE_PROJECT_CONFIG=1`, `OPENCODE_CONFIG=/path/to.json`,
  `OPENCODE_CONFIG_CONTENT='{"$schema":"https://opencode.ai/config.json"}'`.
