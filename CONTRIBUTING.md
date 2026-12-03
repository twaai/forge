# Contributing to Forge

Forge 3.3.1 is a native desktop chat application for compiling and revising
production system prompts.

## Development setup

```bash
npm install
npm run typecheck
npm run build
```

Launch with `forge.bat` on Windows or `./forge.sh` on Linux and macOS.

## Architecture

- `web/` — desktop chat UI, saved-thread rail, model picker, provider logos,
  sounds, and settings
- `web/bridge.js` — page-side shim listing every callable native method
- `src/bridge.ts` — native API surface exposed to the page
- `src/main.ts` — window, `app://` server (CSP headers), bridge allowlist
- `src/forge_session.ts` — Forge-only session and streaming orchestration
- `src/strength.ts` — Forge 3.0 prompt compiler and recovery rails
- `src/session.ts` — shared session, streaming, thinking effort, and history orchestration
- `src/agent/` — agent loop, tool runners, workspace containment, web-fetch guards
- `src/agent/zip.ts` — dependency-free ZIP writer used by `make_zip` and by the
  delivered-files bundle (deflate + CRC32 + central directory)
- `src/core/` — shared provider, vault, history, transport, and drafting primitives
- `src/core/providers.ts` — built-in provider registry, API clients, live model
  refresh, image-capability checks and request serialization, and custom-provider registration. Gateways keep their own account
  catalogs; custom providers use the model IDs entered in Settings if their
  endpoint does not return a usable live list
- `src/core/auth/` — gateway logins and private credentials; `apiGateways.ts`
  handles Vercel and Cloudflare credentials and live model catalogs, while
  `opencodeAuth.ts` handles the local Zen login and the separate Console and Go
  API keys and catalogs
- `src/core/models/` — provider model catalogs
- `src/core/prompts/` — prompt identities, in plain text
- `build.mjs` — esbuild bundle for `dist/` (Node shell, web shell, and provider logos)

Runtime data belongs under `%APPDATA%\Forge` on Windows,
`$XDG_CONFIG_HOME/forge` (or `~/.config/forge`) elsewhere, or the
`FORGE3_DIR` override, and provider keys remain outside the repository. Never
commit `.env`, keys, chat history, configuration files, generated drafts, or
local build output.

The provider registry contains 40 built-in providers. When changing a provider,
keep its model discovery, request dialect, reasoning controls, and fallback
behavior aligned with the provider's current API. Custom-provider model IDs
are user-entered config and must remain available when a custom endpoint does
not support `GET /models`.

Gateway model lists must come from the connected service or account. Keep
gateway credential storage separate from regular provider keys, avoid shipping
fallback model IDs as if they were currently available, and preserve a useful
empty or offline state if a live catalog cannot be reached. Do not expose
OpenCode Zen free chat models in Forge; its free chat access is restricted to
the OpenCode app.

Custom-provider icons can use a bundled logo or an uploaded PNG, JPG, or WebP
image up to 256 KB. The image data is validated and stored with the provider
config. Keep uploads raster-only; do not accept SVG, file paths, or remote URLs.

Chat attachments use the `ImageAttachment` type in `src/core/types.ts`. Keep
the UI file checks, native bridge validation, model capability checks, and
provider-specific image serializers aligned. When a provider's live `/models`
response publishes input modalities, persist its image-capable model IDs in
the live catalogue; also keep model-family detection current for APIs that only
return IDs. Persist attachments with user turns so reopened chats can render
the same images. Do not forward attachments to a fallback model unless that
model is also known to support image input.

## Adding a native method

Three places must agree:

1. the method on the class in `src/bridge.ts`;
2. the name in `BRIDGE_METHODS` in `src/main.ts` — the security allowlist;
3. the name in `web/bridge.js`, the page-side shim.

The bridge allowlist is a security boundary, not a convenience list. Keep all
three declarations in sync when adding a method.

## Prompt placement

The Forge prompt (`src/core/persona.ts`, identities in
`src/core/prompts/prompts.ts`) must reach **every** model call — draft, review,
plain chat, and agent alike. `Forge3Session._forge_prompt()` builds it and is
called by each path. A vault with no persona stored must degrade to the plain
turn note rather than throw, because `PromptSource.get()` raises on a missing
secret.

## Pull-request checklist

- [ ] `npm run typecheck` reports no errors.
- [ ] `npm run build` completes successfully.
- [ ] The desktop window launches and can create, reopen, and revise a chat.
- [ ] New UI elements keep the HTML ids the tests assert, and any new native
      method is added to `BRIDGE_METHODS`, `web/bridge.js`, and `src/bridge.ts`.
- [ ] New storage locations are covered by `.gitignore`.
- [ ] Anything that writes outside the workspace goes through
      `Workspace.resolve()`, which refuses `..` and symlink escapes.
- [ ] Dependencies are reflected in `package.json` and `package-lock.json`.
- [ ] User-visible changes update README, SECURITY (if relevant), and
      CHANGELOG.

Cross-platform changes must preserve Windows, Linux, Apple Silicon macOS, and
Intel macOS packaging.

Release assets must keep the `Forge-<major.minor>-<platform>-<arch>` filenames
documented in `release/README.md`; the in-app updater uses those names to find
the correct binary for each device. Keep the Windows installer as a separate
`-setup.exe` asset; the updater downloads the portable executable, not the
installer. Update the Inno Setup script and release documentation when changing
the Windows install location, shortcuts, or uninstall behavior.

The CI workflow targets Windows, Linux, and macOS. The private `tests/` suite
is not included in this checkout, so `npm test` requires those local test files.
