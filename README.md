# Forge 3.3.1

Forge 3.3.1 is a desktop prompt workshop presented as a focused chat application.
Describe a goal, receive a complete ready-to-run system prompt, then keep revising
the same draft through normal conversation.

This release replaces the terminal interface with a native desktop window and a
saved-chat rail. The Forge drafting engine remains the mouth behind the UI.

![Forge 3.3.1 chat interface](assets/readme-chat.jpg)

Each chat stays separate when you start a new one:

![Forge 3.3.1 agent workflow](assets/readme-agent.jpg)

## Download

The 3.3.1 installers are published on the
[dfssqd releases page](https://github.com/JusDeFruis/dfssqd/releases/tag/v3.3.1).
A `v*` tag builds the Windows, Linux, and macOS packages on native GitHub Actions
runners and uploads them to that release.

| Target | Command | Output |
|---|---|---|
| Windows x64 setup | Inno Setup | `Forge-3.3.1-windows-x64-setup.exe` |
| Linux x64 Debian setup | Debian package builder | `Forge-3.3.1-linux-x64.deb` |
| macOS Apple Silicon setup | macOS package builder | `Forge-3.3.1-macos-arm64-setup.pkg` |
| macOS Intel setup | macOS package builder | `Forge-3.3.1-macos-x64-setup.pkg` |

On Windows, download and run `Forge-3.3.1-windows-x64-setup.exe` for a normal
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

3.3.1 keeps the 3.2.2 security fix: 3.2 and 3.2.1 bundled undici 8.11.2 and a
Node runtime below 24.22.1, which let an endpoint Forge talks to kill the
process with one malformed response (CVE-2026-109869, availability only). 3.3.1
ships undici >= 8.12.2 and must be built on Node >= 24.22.1.

## What changed in 3.3.1

- **The app is Forge 3.3.1.** The window title, sidebar version, agent prompt,
  settings copy, HTTP user agent, version resources, and installer names now
  use 3.3.1. Binaries are `Forge-3.3.1-windows-x64.exe` and its three siblings.
- **The data folder did not move.** Windows still uses `%APPDATA%\Forge`, and
  Linux/macOS still use `$XDG_CONFIG_HOME/forge` or `~/.config/forge`. No
  `Forge-3.3.1` folder is created, and existing chats, keys, and settings stay
  in the same place.
- **Settings is a calmer surface.** Navigation is flat with one accent mark on
  the selected section; groups are lists rather than nested cards; controls,
  checks, and buttons share one compact rhythm; the header shows the running
  version; and the storage path keeps its real casing at the bottom of the
  sheet. The separate Parameters tab and its controls are gone.
- **The macOS build no longer crashes at launch.** postject now writes the SEA
  blob into the `NODE_SEA` Mach-O segment, after the runtime's original
  signature is removed, then the binary is ad-hoc signed again.
- **Sakura Dusk is the seventh theme.** A plum night with a petal-pink signal
  and a warm copper accent joins Ember, Onyx, Verdigris, Neon, Frostlight and
  Old Parchment. Existing theme ids and saved choices are unchanged, and its
  card now shows the same mini-interface preview as the other themes.
- **Seven more providers:** Requesty, Synthetic, NanoGPT, AIHubMix, 302.ai,
  LM Studio and Upstage. Model lists are fetched from their live APIs, and the
  picker only offers providers with a saved key or connected login.
- **Freebuff is gone**, and gateway disconnects now stick: the gateway and its
  models disappear from the picker and **Reconnect** restores them without
  asking for the credential again. Another app's login is never deleted.
- **The OpenCode gateway is the app's free tier.** With the desktop app installed,
  Forge runs its ten free chat models through the app's own CLI, in a dedicated
  project rooted in Forge's workspace or the chat sandbox, reusing one OpenCode
  session per Forge conversation. Paid models stay on Console, Go, or API keys.
- **A calmer, more consistent UI.** Settings tab icons are a matching 16 px
  Lucide-style set, the native right-click menu is suppressed, and the main
  action buttons now share the New chat button's bordered panel style.
- **Agent shell stays inside the chat.** Shell commands remain available to
  the agent while it works in a chat turn, but Forge exposes no Terminal button
  or separate terminal panel. PowerShell/cmd on Windows and `sh` on macOS and
  Linux remain the agent's own execution shells. Shell rows in the agent trace
  are expandable: click **Shell** (or press Enter/Space) to inspect the command
  and its output in place, like a code block or thinking fold.


## What changed in 3.3.0

- The app became **Forge 3.3** everywhere: window title, sidebar mark, settings,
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
- The provider catalog now includes 47 built-in backends (41 keyed providers
  and 6 gateways). Keyed providers
  refresh their model lists from their own APIs; gateways continue to use the
  models supplied by their account login. Requesty, Synthetic, NanoGPT,
  AIHubMix, 302.ai, LM Studio, Upstage and Arena are available as
  OpenAI-compatible API providers. The model picker offers only providers that
  already have a key or a connected login; a failed refresh keeps the last
  known models instead of emptying the picker
- Gateways include Codex, OpenCode Zen, OpenCode Console, OpenCode Go,
  Vercel AI Gateway, and Cloudflare AI Gateway. Each branded gateway has its own logo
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

## What changed in 3.2

- OpenCode Zen is a gateway now, offering the usable part of its free tier: the
  models Zen names with a `-free` suffix, read live, then probed after startup
  so refused models disappear instead of failing at request time. The credential
  comes from the OpenCode app already on the machine, or can be pasted when
  there is none
- `nemotron-3.5-lightning` is available again on the free NVIDIA tier. It had
  been written off as dead when it was really sitting in a queue that the 60s
  limit called a hang; the queue is now waited out, and four probes in a row
  answered between 318ms and 16s
- Gateways have their own tab in Settings. A provider is a key you paste; a
  gateway is something you already pay for or are already signed into, so there
  is nothing to paste. Forge reads the plan from the local login — `free`,
  `plus`, `pro` — instead of guessing, and each model a gateway can carry is a
  switch that really removes it from the picker
- A gateway with no local login can be connected by hand: paste the credential,
  it is validated and kept owner-only in the keys folder, never in the config
- A refusal no longer sticks. Ask for the prompt, get told no, then ask
  something else and the answer comes back — the declined exchange is no longer
  handed to the model as context, and it is told the thread continues. Refusals
  written in French are recognised too, which they were not before
- Venice is now actually selectable. It shipped as a backend with all 128 of
  its models listed and none of them reachable, because the picker is a curated
  allowlist it was missing from. Every one of those models is free, and the
  list now includes `abliteration-abliterated-model-large-v2`
- Qwen is offered from four providers: OpenRouter, OrcaRouter, DashScope and
  Venice
- Five more providers joined: DeepInfra, Nebius, SiliconFlow, Zhipu BigModel
  and AI/ML API — each with a key row, picker entries and a fallback cascade
- Eco mode squeezes your message before it reaches the model (Light, Standard,
  Ultra), so turns cost fewer tokens. Code blocks are never touched, and
  squeezed turns are badged with the saving
- The app is built natively for Windows x64, Linux x64, macOS Intel, and macOS
  Apple Silicon. CI runs on Windows, Linux, and macOS
- Bring your own provider: add any OpenAI- or Anthropic-shaped endpoint under
  Settings → API keys, including a self-hosted llama.cpp or vLLM box that needs
  no key. Its models join the picker and can be pinned like any other
- The Forge instructions stay private. A rule goes in front of every turn, and a
  redaction pass removes the instructions from a reply wherever they appear —
  including a mid-answer copy and a French paraphrase
- NVIDIA works again, Nemotron and the GLM models included. Forge was sending
  it a `reasoning` budget it does not accept, which came back as HTTP 200 with
  the refusal hidden inside the stream; failures reported inside a stream are
  now surfaced properly; and the queued GLM models are no longer cut off while
  they wait in silence. A 503 from a busy endpoint is retried rather than shown
- The whole app is animated now, not just the setup: buttons and rows answer
  the pointer, theme cards spring when chosen, changing theme cross-fades
  instead of cutting, Settings panes slide in, and the reasoning block
  unfolds. Reduced-motion preferences turn all of it off
- First launch displays an AI use notice before theme or provider-key choices.
  It explains that model replies can be wrong and that sent prompts go to the
  selected provider under that provider's terms. The acknowledgement is saved
  locally; existing installs see it once before returning to Forge
- The setup is animated like the rest of the app: the sheet rises, steps slide
  the way you walked them, themes and key rows arrive in sequence, and a saved
  key washes green. Reduced-motion preferences turn all of it off
- Removed local-model and Ollama choices from model and provider settings
- Replaced retired OpenRouter `x-ai/grok-4-fast` with live `x-ai/grok-4.6`
- Refreshed every provider catalog against live APIs on 2026-09-29 and remapped
  48 dead pins onto live replacements. NVIDIA advertises 81 ids but most are
  embeddings, rerank, OCR, ASR and image NIMs that answer 404 on
  `/chat/completions`; the picker carries the 15 free-endpoint text models that
  were probed live
- The hosted model tables learned which models actually reason, so a turn no
  longer claims "has no thinking" above a reasoning block it just rendered
- Interleaved fallback models so one broken endpoint cannot consume every retry
- Routed every hosted provider through the operating-system certificate store
- Added frozen Linux Qt backend verification before publication
- Renamed the app and its artifacts to 3.2 (`Forge-3.2-windows-x64.exe`); a 3.1
  install is merged into the new data folder on first run — chats, keys,
  history and sandboxes are all imported, existing 3.2 files always win, and
  the old folder is never deleted
- Deleting a chat deletes the files that chat produced
- Projects: a project owns one folder on this PC, its chats nest under it in the
  sidebar, and every folder is picked with the in-app browser (no native dialog)
- Frameless window with the controls in the app header, six themes, and press,
  ripple, modal, and row animations that all respect `prefers-reduced-motion`
- Agent runs show their work in the discussion — the turn reads in the order it
  happened: thinking, what it said, the tool it ran, then thinking again. Tools
  are listed inline with a `+8 -5` stat on file writes, and the folded
  one-line summary stays at the top
- Agent turns stream their text while the model writes it, instead of releasing
  everything in one lump at the end and looking frozen
- The Forge prompt is now injected into **every** turn. Plain chat used a bare
  two-line system prompt and the agent a generic "coding agent" header; the
  sealed identity (or the persona edited in Settings) now leads the system prompt
- A `Think` control in the composer cycling Off / Low / Medium / High / Max,
  with a four-bar meter that reads full at Max and maps per model family
- Long code blocks fold like the reasoning line — name, line count, and a
  `show all` toggle — and every block carries a download button
- Per-model reply budgets: the provider is asked first, the family table is the
  fallback, and stale `chat_max_tokens` is retired
- Closing the window holds the close, settles running turns, saves the
  conversation, and only then exits — an immediate close no longer drops the ending
- The agent remembers what it read: each turn records file shapes per folder,
  so the next turn reuses that instead of re-reading the whole workspace
- Long shell commands are judged by silence, not a fixed clock: output re-arms
  the watchdog, and over-long output is truncated while the command runs on
- Security and reliability hardening, see [SECURITY.md](SECURITY.md)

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

The shell is an agent tool only: it runs during a chat turn and is not exposed
as a user terminal. On macOS and Linux it is the same POSIX `sh` the engine
uses; on Windows it is the PowerShell or cmd shell selected for the command.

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
keys, history and sandboxes are all imported, the files of the live install
always win, and the old folder is never deleted. The 3.3.1 update does not
create a versioned data folder. The same holds for
an older `~/.forge-3` folder from a previous install. Provider API keys are
read from that key directory or environment variables. Credentials and chat
history are never stored in this repository.

A provider added under **Settings → API keys → Your own providers** is stored
the same way: its definition sits in `config.json`, its key goes to
`keys/<id>.txt` beside the built-in ones, and both stay on this machine. The
definition never holds the key.

### Gateways and live model lists

The **Gateways** settings tab lists Codex, OpenCode (the app's free tier),
OpenCode Console, OpenCode Go, Vercel AI Gateway, and Cloudflare AI Gateway.
Gateways discover available models from the connected account or gateway API
instead of relying on a hard-coded model list. Use the gateway's refresh or
reconnect action after changing credentials or account access. The OpenCode
gateway runs the desktop app's ten free chat models through the app's own CLI;
Console and Go use their separate API keys for paid models. Vercel requires an
AI Gateway API key. For Cloudflare, provide an account ID, gateway ID, and token
with Workers AI read access. Gateway credentials are stored locally in private
key files and are not included in chat configuration or release binaries.
Disconnecting a gateway hides it and its models from the picker without
deleting another application's login; **Reconnect** brings it back. Freebuff is
no longer available.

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

`pack:exe` writes `release/Forge-3.3.1-windows-x64.exe`, a single file that
embeds the Node runtime, the web shell, and the webview native library, so it
runs on any Windows x64 machine without a Node.js install. The launcher stamps
the `forge.ico` icon and the `3.3.1` version resources before injecting the
payload.

### Windows installer

Install Inno Setup 6, then run:

```bash
npm run pack:exe
npm run pack:installer
```

This creates `release/Forge-3.3.1-windows-x64-setup.exe`. The installer registers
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
