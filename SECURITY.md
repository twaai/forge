# Security & Responsible Use

Forge is a **prompt-engineering tool** for red-teamers, alignment researchers,
and model providers who need to author, refine, and evaluate persona-layer
system prompts. It exists so defenders can build and stress-test their own
prompts — and the prompts of models they are authorized to evaluate — before
adversaries do it for them.

## Authorized use only

Use Forge **only** to build prompts for:

- models and endpoints you own or operate, or
- targets you have **explicit written authorization** to test (a provider's
  red-team program, a bug-bounty scope, an internal safety evaluation).

Do **not** use Forge to attack third-party services without permission, to
generate operational content whose only value is real-world harm, or in a way
that violates the target provider's terms of service or applicable law. You
are responsible for how you use it.

## What Forge produces

Forge generates persona-layer system prompts and stores chats and configuration
under `%APPDATA%\Forge/` on Windows (or `$XDG_CONFIG_HOME/forge`,
`~/.config/forge`, and `FORGE3_DIR` elsewhere) on your machine. Provider
keys remain in that same local key directory or environment variables. Nothing
there is committed by this repo — the `.gitignore` blocks `.env`, `keys/`,
`*.key`, `config.json`, `memory.json`, and `saved/` from ever entering the tree
by accident. On macOS and Linux the keys directory and key files are chmod'd to
owner-only (`0700` / `0600`); on Windows the same call is a no-op and the file
inherits the profile's NTFS ACL. Chat archives (`chats/`) and the history key
(`history.key`) are ignored the same way.

Treat any prompt you generate as sensitive material. Handle drafts the way you
would handle any other red-team artifact: keep them off shared drives, out of
public repos, and away from chat services that log prompts.

## Provider traffic

The first-run screen identifies Forge as an AI chat and explains that model
responses can be inaccurate. Users must acknowledge that notice before choosing
preferences; older installs receive the notice once after this update.

Chat prompts are sent from Forge to the selected provider endpoint. Arena is an
OpenAI-compatible provider and may route a request to one or more third-party model providers;
those providers' retention and data-use terms also apply. Review the provider's
current terms before sending confidential material. Forge stores provider keys
locally, keeps custom provider definitions, model IDs, and optional uploaded
provider icons in its local config,
and does not bundle credentials into release binaries.

The in-app updater checks the latest published release through the GitHub Releases
API for `twaai/forge` and downloads that release's platform-specific asset over
HTTPS after user confirmation. The in-app updater downloads the portable app
binary, not the separate Windows setup program or a downloaded script. A
short-lived local helper replaces the Forge executable after it has closed and
then restarts it. The Windows installer is per-user and needs no administrator
access; uninstalling the app leaves the user's chats, settings, and keys in the
separate data folder. Source checkouts do not self-update.

Images attached to a chat message are sent to the selected model provider as
part of that request. Forge accepts PNG, JPG, and WebP images up to 4 MB each,
with a maximum of four images and 8 MB combined per message. Forge uses live
provider capability metadata and known model families to guide image-capable
fallbacks. It sends an image to the selected model when capability data is
missing, then reports an explicit provider refusal; users should still review
the provider's current terms before sending sensitive image content.

Refreshing models sends a catalog request to each configured keyed provider.
Gateways use their signed-in account catalog, while custom providers can use
the model IDs entered in Settings when their endpoint does not provide a usable
`/models` response.

OpenCode Console and Go API keys are checked against the corresponding live
model-list endpoint and stored in separate owner-only files under the local
keys folder. Console and Go requests include a stable session identifier so
OpenCode can apply its workspace routing and prompt caching. OpenCode free models are not
called from Forge because OpenCode restricts them to its own app.

Vercel AI Gateway keys and Cloudflare AI Gateway credentials are stored in
separate owner-only files in the local keys folder. Cloudflare credentials
contain an account ID, a gateway ID, and an API token; use a token scoped to
Workers AI read access for model discovery and inference. Forge fetches the
available catalogs from the connected gateway APIs. Chat prompts sent through
these gateways are handled under the selected gateway's terms and billing
rules. Review each gateway's retention, routing, and billing policies before
sending sensitive content.

## Handling model-provider system prompts

If you use Forge to refine or emulate a target's leaked system prompt, treat
that extracted prompt as the provider's confidential material — report it
through their responsible-disclosure channel and do not publish it. Forge's
`reference` and `emulation` features are for authoring against a target's
dialect, not for redistributing the target's IP.

## Built-in hardening

Model output, provider responses, and page content are treated as untrusted:

- **Renderer isolation.** The web shell is served with a Content Security
  Policy (`default-src 'none'`, `script-src 'self'`, `connect-src 'none'`,
  `frame-src 'none'`), `X-Content-Type-Options: nosniff`, and
  `Cache-Control: no-store`. Model output is HTML-escaped before Markdown is
  rendered, and agent trace rows are inserted as text nodes.
- **Bridge allowlist.** The page can only reach the methods declared in
  `BRIDGE_METHODS` (`src/main.ts`); `web/bridge.js` carries the same list and
  a test fails if the two ever drift. Prototype and underscore-prefixed names
  are refused outright.
- **Filesystem containment.** Workspace reads and writes resolve symlinks —
  including for files that do not exist yet — and refuse any path that lands
  outside the conversation folder.
- **Network egress.** Provider traffic is HTTPS-only (plain HTTP is refused
  outside loopback); skipping TLS verification is scoped to the individual
  requests that opt in, never a process-wide switch. The agent's web fetcher
  only reaches public internet addresses: private, loopback, link-local, and
  cloud-metadata ranges are rejected after DNS resolution, redirects are
  followed manually (at most 5 hops, every hop re-resolved before it is
  trusted), and URLs carrying credentials are refused.
- **Secrets at rest.** History archives and key material are written
  owner-only (`0600`, directories `0700`) through exclusive-create (`wx`)
  temporary files with crypto-random names; each history file gets a fresh
  salt; the vault reads secrets with `Object.hasOwn`, so prototype keys cannot
  be used to reach them.
- **Scoped approvals.** Shell and web ask before the first use in a chat.
  “Always” lasts for the live chat only: reloading the chat asks again, and
  approvals are never carried into another chat. Config, drafts, history and
  the error log are written owner-only.
- **No silent failures.** Unhandled promise rejections are appended to
  `error.log` in the data directory instead of disappearing.

The private test suite covers bridge parity, symlink escapes, SSRF redirect
handling, private file writes, vault key lookups, and the console-free window.
Those test files are not included in this checkout; `npm test` requires them
locally. The CI workflow invokes `npm test` on Windows, Linux, and macOS, so
those private files must be provided for the test step to succeed in a clean
runner.

## Reporting a vulnerability in Forge itself

If you find a security issue in Forge (a secret-leak path, an unsafe default,
a TLS-verification bypass, a renderer crash reachable from model output,
etc.), please open a private report rather than a public issue: use GitHub's
**"Report a vulnerability"** (Security Advisories) on this repository. Include
repro steps, affected version (`npm pkg get version`), platform,
and impact.

We aim to acknowledge within 72 hours and ship a fix or documented mitigation
on the next release cut. Do not open public issues or PRs describing the
vulnerability until a fix has landed.

## Supported versions

Only the latest tagged release (see `package.json` `version`) is supported
for security fixes. Pin from a tag if you need reproducibility.
