# Forge 3.3

Forge 3.3 is a desktop prompt workshop presented as a focused chat application.
Describe a goal, receive a complete ready-to-run system prompt, then keep revising
the same draft through normal conversation.

This release replaces the terminal interface with a native desktop window and a
saved-chat rail. The Forge drafting engine remains the mouth behind the UI.

![Forge 3.3 chat interface](assets/forge-3-3-chat.png)

An agent turn reads in the order it happened — thinking, what it said, the
tool it ran — with a line stat on every file it touched:

![Forge 3.3 agent turn](assets/forge-3-3-agent.png)

## Download

Prebuilt binaries are not committed to the repository. FORGE supports Windows,
Linux, and macOS; the native executable must be built on its target OS:

| Target | Command | Output |
|---|---|---|
| Windows x64 installer (recommended) | `npm run pack:exe && npm run pack:installer` | `release/Forge-3.3-windows-x64-setup.exe` |
| Windows x64 portable app | `npm run pack:exe` | `release/Forge-3.3-windows-x64.exe` |
| Linux x64 | `npm run pack:bin -- --target=linux-x64` | `release/Forge-3.3-linux-x64` |
| macOS Apple Silicon | `npm run pack:bin -- --target=darwin-arm64` | `release/Forge-3.3-macos-arm64` |
| macOS Intel | `npm run pack:bin -- --target=darwin-x64` | `release/Forge-3.3-macos-x64` |

On Windows, download and run `Forge-3.3-windows-x64-setup.exe` for a normal
application installation. It installs Forge for the current Windows account,
adds it to the Start menu, and offers an optional desktop shortcut; it does not
need administrator access. Forge then appears in Windows' installed-app list
and can be removed there. Removing Forge leaves chats, settings, and provider
keys in your user data folder. Use the `-windows-x64.exe` file when you want a
portable copy without an installer. The installer is currently unsigned, so
Windows SmartScreen may show its usual warning for a downloaded app.

Windows uses WebView2, which is included with Windows 11 and installed on
demand on Windows 10. macOS uses its built-in WebKit. Linux needs WebKitGTK
4.1 and libxdo; the app checks for both at launch and asks the system to install
the runtime when a supported package manager is available. To run from source,
install Node.js 24.22.1 or newer, install the target platform's native WebView
dependencies, then run `npm install`, `npm run build`, and `npm start`.

3.3 keeps the 3.2.2 security fix: 3.2 and 3.2.1 bundled undici 8.11.2 and a
Node runtime below 24.22.1, which let an endpoint Forge talks to kill the
process with one malformed response (CVE-2026-109869, availability only). 3.3
ships undici >= 8.12.2 and must be built on Node >= 24.22.1.

## What changed in 3.3

- The app is **Forge 3.3** everywhere: window title, sidebar mark, settings,
  agent system prompt, executable name (`Forge-3.3-windows-x64.exe`), version
  resources, and the data folder. The version now lives in one file
  (`src/core/version.ts`) instead of being typed into the tree in a dozen
  places
- The whole shell was restyled: more air between turns, a calmer measure in
  the answer, a taller rail, a wider settings sheet, a deeper code-block
  header, and one rhythm for the labels, the notes and the buttons. The six
  palettes and the existing icons are untouched — only the arrangement
  changed
- The agent transcript grew a spine: the steps of a run are joined by a
  hairline, so a long run reads as one path instead of a pile of rows
- The empty screen now says what the keyboard does: `Ctrl N` new chat,
  `Ctrl F` find a chat, `Ctrl ,` settings, `↑` reuse the last ask
- The version shown in the sidebar and under Settings → Credits comes from
  the engine at startup, so the two can never drift apart
- **Check all releases** at the bottom of Settings checks the newest published
  GitHub Release, including test releases with non-version tags. The button
  turns blue when a new release is available; after
  confirmation, Forge downloads the Windows, Linux, or macOS binary that matches
  this device and restarts with the new version.
- Local and custom API models use output-token limits reported by their `/models`
  metadata when available, with a model-family default when the server omits
  them. The experimental llama.cpp test uses the context size stored in the
  model by default; set Context size to a positive number to override it.
- The provider catalog now includes 40 built-in providers. Keyed providers
  refresh their model lists from their own APIs; gateways continue to use the
  models supplied by their account login. Arena is available as an
  OpenAI-compatible API provider
- Gateways include Codex, OpenCode Zen, OpenCode Console, OpenCode Go, Vercel
  AI Gateway, and Cloudflare AI Gateway. Each branded gateway has its own logo
  and credential flow; model lists are loaded from its live API when the
  gateway is connected and refreshed. OpenCode Zen reads the local OpenCode
  login; Console and Go use their separate API keys and plan-specific catalogs.
  Vercel uses an AI Gateway API key. Cloudflare uses an account ID, gateway ID,
  and Workers AI token. OpenCode free chat models are restricted to its own
  app, so Forge directs users to Console or Go for compatible model access
- Provider keys are easier to manage: search the full provider list in
  Settings, and recognize providers by their small colored marks in the key
  list and model picker. Custom providers can use a bundled provider logo or
  an uploaded PNG, JPG, or WebP icon
- Custom providers keep using the model IDs entered in their settings, even
  when their endpoint does not expose a `/models` route. OpenAI-compatible and
  Anthropic-compatible endpoints are supported
- Eco mode now sends the selected compression level to the engine. The composer
  reports savings returned by the actual compression, rather than a guessed
  preview. Code blocks remain unchanged
- Chat messages can include up to four PNG, JPG, or WebP images. Paste them
  from the clipboard or drag them into the
  composer. Images appear in the conversation history and are sent to the
  selected provider with the prompt. Forge uses live capability metadata and
  known model families to choose safe fallbacks; an unrecognized selected
  model is still tried, and a provider refusal is shown clearly
- Thinking and reasoning labels are now compact expandable badges, with a
  clearer open state and a subtle activity mark while reasoning is streaming

## Agent tools

A tool-capable turn runs in a private per-session sandbox. Shell and web are
always offered and ask for permission the first time they are used. “Always”
means for the live chat only: reloading the chat asks again, and switching
chats never carries an approval across.

| Tool | What it does |
|---|---|
| `list_files` / `read_file` / `search_files` | Inspect the workspace |
| `write_file` / `replace_in_file` | Create and edit files |
| `run_command` | Run a shell command (asks first) |
| `web_search` / `web_fetch` | Search and read the web (asks first) |
| `make_zip` | Bundle the workspace into a `.zip` the user downloads |
| `ask_user` | Ask a question only the user can answer |

Files a turn stages are listed under **Delivered files** and can be downloaded
one by one, or as a single archive with **Download all as .zip**. Stopping a
turn keeps the text it already wrote and the files it already staged.

## Your own instructions

Settings → **Prompts** holds a prompt of your own. Typing saves on its own;
**Save** files it as a named entry you can pick back with one click or delete.
**Forge** is listed first as the default, selected whenever the box is empty,
and cannot be removed. Switch a prompt on and it is injected in front of every
turn — draft, review, chat and agent alike — placed after Forge's own prompt so
it reads as the final instruction. Switch it off and your text stays on this
machine without going anywhere.


## Core chat release

- Full chat layout with streaming responses and Markdown rendering
- Saved workshop threads with rename, search, reopen, and delete
- Projects and per-conversation folders with an in-app folder browser
- Model picker covering verified hosted providers
- Separate Forge configuration and encrypted local chat history
- Stronger PURPOSE / ROLE / TASK / OUTPUT prompt compilation
- Refusal recovery and document-continuation retry rails
- Thinking effort control: one generic scale (off/low/medium/high/max) that each
  model family maps to its own native knob — token budget, effort level, or
  thinking level — with the level shown on the waiting line
- Capability-aware thinking: a model that cannot think runs the turn with
  thinking off, a model that always reasons runs at its lowest level, and the
  chat says in plain words which level it actually got
- Agent mode with permission prompts for shell and web tools, plus a foldable
  run trace (steps, tool arguments, and results) kept with the finished turn
- When the model asks a question, the proposals become numbered rows and a
  free answer sits underneath. Passing — with the close control, the backdrop,
  Escape or the **Pass** button — tells the model the question was passed and
  that it must move on; a repeat of a passed question is answered by the engine
  and never shown again
- The run trace streams its text live while the model writes, so a long
  max-effort turn shows its work instead of a frozen status line
- Runtime stop that cancels the stream, kills running shell commands, and
  aborts in-flight web fetches
- Runs on Windows, Linux, and macOS from source, with native single-file builds
  for Windows x64, Linux x64, macOS Intel, and Apple Silicon

## Run from source

The desktop window, the chat runtime, and the prompt engine are written in
TypeScript and run on Node.js 24.22.1 or newer. No Python installation is involved.

From a source checkout, `forge.bat` installs the Node dependencies and builds
the app on its first run, then starts the native window.

Windows:

```powershell
.\forge.bat
```

Linux / macOS:

```bash
./forge.sh
```

Both launchers are equivalent to:

```bash
npm install
npm run build
node dist/main.js
```

## Local data

Forge stores chats, model selection, generated history keys, and provider API
keys under `%APPDATA%\Forge` on Windows, `$XDG_CONFIG_HOME/forge`
(or `~/.config/forge`) on Linux and macOS, or the `FORGE3_DIR` override.
An existing 3.2 install is merged into the new folder on first run — chats,
keys, history and sandboxes are all imported, the files of the live 3.3
install always win, and the old folder is never deleted. The same holds for
an older `~/.forge-3` folder from a previous install. Provider API keys are
read from that key directory or environment variables. Credentials and chat
history are never stored in this repository.

A provider added under **Settings → API keys → Your own providers** is stored
the same way: its definition sits in `config.json`, its key goes to
`keys/<id>.txt` beside the built-in ones, and both stay on this machine. The
definition never holds the key.

### Gateways and live model lists

The **Gateways** settings tab lists Codex, OpenCode Zen, OpenCode Console,
OpenCode Go, Vercel AI Gateway, and Cloudflare AI Gateway. Forge discovers
available models from the connected account or gateway API instead of relying
on a hard-coded model list. Use the gateway's refresh or reconnect action after
changing credentials or account access. OpenCode Zen reads the local OpenCode
login; Console and Go require their own API keys. Vercel requires an AI Gateway
API key. For Cloudflare, provide an account ID, gateway ID, and token with
Workers AI read access. Gateway credentials are stored locally in private key
files and are not included in chat configuration or release binaries. OpenCode
Zen free chat models are not available through Forge; use Console or Go for
supported OpenCode API access.

### Automatic chat compression

Settings → **Eco** can automatically summarize older turns near the model's
published context limit. If a provider does not publish that limit, Forge
compacts and retries when the provider reports that the context is full. Recent
turns are kept verbatim, and the full conversation remains visible and saved.
Turn this option off to send the entire history until the provider rejects it.
Eco's Light, Standard, and Ultra levels separately compress the text of each
new message before it is sent.

### Image input

Attach up to four PNG, JPG, or WebP images per message. Each image can be up to
4 MB and the combined image data can be up to 8 MB. Paste an image from the
clipboard or drag image files into the composer; there is no image attachment
button.
FORGE uses live provider metadata and known model families to identify models
that accept images. The selected model still receives the image when its
capability is unknown; if its provider rejects image input, FORGE explains why.
Fallback models are limited to models known to accept images. Image data is sent
to the selected provider with the message, so review the provider's data-handling
terms before including sensitive images.

Chat history is encrypted at rest with a generated key kept beside it, and the
history and secret files are created owner-only. See
[SECURITY.md](SECURITY.md) for the full list of hardening measures and the
reporting process.

## Development

```bash
npm run typecheck
npm run build
npm run dev
```

`npm run typecheck` checks the TypeScript tree, `npm run build` creates the
desktop app bundle, and `npm run dev` builds and starts the window.
`npm run start` runs the built app directly. The private `tests/` suite is not
included in this checkout, so `npm test` requires those local test files.

The CI workflow in `.github/workflows/ci.yml` runs on Windows, Linux, and
macOS. The release workflow builds each binary on its native runner; packaging
does not cross-compile.

### Windows executable

```bash
npm run pack:exe
```

`pack:exe` writes `release/Forge-3.3-windows-x64.exe`, a single file that
embeds the Node runtime, the web shell, and the webview native library, so it
runs on any Windows x64 machine without a Node.js install. The launcher stamps
the `forge.ico` icon and the `3.3.0` version resources before injecting the
payload.

### Windows installer

Install Inno Setup 6, then run:

```bash
npm run pack:exe
npm run pack:installer
```

This creates `release/Forge-3.3-windows-x64-setup.exe`. The installer registers
Forge as a per-user Windows application, creates a Start menu shortcut, offers
an optional desktop shortcut, and registers an uninstaller. It needs no admin
rights and does not remove Forge's user data when uninstalled. The installer is
unsigned, so Windows SmartScreen may show its usual warning for a downloaded
app.

### Updating an installed release

Use **Check all releases** at the bottom of Settings. Forge checks the newest
published release on [GitHub](https://github.com/twaai/forge/releases),
selects the binary matching the current platform and architecture, and asks
before downloading. After download, Forge closes so a small system helper can
replace the running executable and reopen it. Source checkouts cannot replace
the Node.js process; update those from the release page or rebuild from source.

## Maintainer

Created by [twaai](https://github.com/twaai), developed and maintained by
[JusDeFruis](https://github.com/JusDeFruis). The same credits ship in the app
under Settings → Credits.

## Legal

Forge is private and proprietary. Copyright 2026 twaai. All rights reserved.

The copyright holder grants a limited, revocable permission to **run** Forge,
without copying it and without redistributing it, solely to test systems you
own or that you have explicit written permission to test.

**Authorized use only.** Do not use Forge to attack systems you do not own, or
to handle material you are not permitted to hold. Model output is untrusted
input — review it before acting on it.

Forge is provided "as is", without warranty of any kind. The authors are not
responsible for direct or indirect damages, data loss or corruption, including
files the agent writes, unauthorized use or misuse, and security
vulnerabilities. By using it you accept full legal responsibility for your
actions; consult a lawyer if unsure. Nothing in the LICENSE file limits rights
that cannot lawfully be waived.

See [LICENSE](LICENSE) for the full text, [SECURITY.md](SECURITY.md) to report
a vulnerability privately, and [NOTICE](NOTICE) for third-party components.
