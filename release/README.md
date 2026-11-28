# release/

This folder is where the native packer writes its built artifacts.

The binaries themselves are deliberately **not** committed: a single Windows
build is about 97 MB, and once it is in the history every clone and every fork
carries that weight forever. Only this file is tracked, so the folder is
visible in the repository and its purpose is documented here.

## Build it yourself

Packaging needs Node 24.22.1 or newer (the packer says so up front instead of
failing late). 24.22.1 is a security floor, not a style choice: it is the Node
release whose internal undici carries the CVE-2026-109869 fix. Then:

```bash
npm install
npm run typecheck
npm run build
npm run pack:exe
npm run pack:installer
```

`pack:installer` requires Inno Setup 6 on Windows. It packages the Windows
single-file binary as a per-user application installer with Start menu and
optional desktop shortcuts and an uninstaller.

Build on the target OS; the single-file packer does not cross-compile. Use
`npm run pack:bin -- --target=<target>` for Linux and macOS targets listed
below. Linux needs WebKitGTK 4.1 and libxdo runtime libraries; Windows uses
WebView2, and macOS uses its built-in WebKit.

## What you get

The installed Forge app can check all GitHub releases from the bottom of
Settings, including test releases with non-version tags. It downloads the
matching portable platform binary and, after the user confirms, replaces the
running executable after shutdown and restarts Forge.
Stable asset names use the `Forge-<major.minor>-<platform>-<arch>` convention
shown below. For non-version tags, the updater selects the asset matching the
current platform and architecture. Source runs cannot self-replace.

| Target | Output |
|---|---|
| Windows x64, installer | `Forge-3.3-windows-x64-setup.exe` |
| Windows x64, portable single file | `Forge-3.3-windows-x64.exe` |
| Linux x64, single file | `Forge-3.3-linux-x64` |
| macOS Apple Silicon, single file | `Forge-3.3-macos-arm64` |
| macOS Intel, single file | `Forge-3.3-macos-x64` |

The Windows build embeds the Node runtime, the web shell and the WebView2
native library, so it runs on any Windows x64 machine without a Node.js
install. The packer stamps the `forge.ico` icon and the `3.3.0` version
resources before injecting the payload. Windows SmartScreen asks for
"More info" then "Run anyway" on unsigned downloads. The installer writes the
app under the current user's Local AppData programs folder without elevation;
uninstalling it leaves `%APPDATA%\\Forge` and its data intact.

Every binary built by `v3.2.2` and later fixes CVE-2026-109869 in both HTTP layers: the
bundled undici is >= 8.12.2 and the embedded Node is >= 24.22.1 (internal
undici 7.30.1). A 3.2 / 3.2.1 binary has neither and can be crashed by any
endpoint it fetches from.

## Providers and model catalogs

The app includes 40 built-in providers. For keyed providers, use **Settings →
API keys → Refresh models** to request the current model list from each
provider. Gateways include Codex, OpenCode Zen, OpenCode Console, OpenCode Go,
Vercel AI Gateway, and Cloudflare AI Gateway. They display their own service
logos and load their model catalogs from the connected account APIs. Console
and Go use separate plan-specific routes and API keys; Zen reads the local
OpenCode login. Vercel uses a Gateway API key. Cloudflare needs an account ID,
gateway ID, and Workers AI token. OpenCode free chat models only work in the
OpenCode app. Arena is configured as an OpenAI-compatible API provider.

Custom providers are configured under **Settings → API keys → Your own
providers**. Enter the model IDs supported by the endpoint; Forge keeps those
models in the picker even when the endpoint does not implement `/models`.
Choose a bundled provider logo or upload a PNG, JPG, or WebP icon up to 256 KB.
Provider keys stay in the local keys folder and are not packaged in the
executable. Settings can search all providers by name.

Eco mode compresses the message locally before sending it. The actual savings
returned by the engine are shown on the sent message; the local preview does
not invent a savings percentage. Thinking details remain collapsed until
opened from their badge.

## Chat images

The chat accepts up to four PNG, JPG, or WebP images per message, up to 4 MB
each and 8 MB combined. Users can paste images or drag them into the composer;
there is no image attachment button. Images are saved with the chat and sent to the selected provider
to the selected provider. Forge uses live capability metadata and known model
families for fallback selection. The selected model receives the image even
when its capability is unknown; if the provider rejects it, Forge displays an
explanation. Image contents are provider-bound data; users should review the
selected provider's terms before sending sensitive images.

## Publishing a binary

Attach the built file to a GitHub Release rather than committing it:

```bash
gh release create v3.3.0 release/Forge-3.3-windows-x64.exe \
  release/Forge-3.3-windows-x64-setup.exe \
  --title "Forge 3.3.0" --notes "See CHANGELOG.md"
```

Four portable single-file artifacts, one per platform, are built natively on
GitHub Actions (SEA cannot cross-build). The Windows runner also packages the
portable executable into the setup installer:

| Runner | Command | Output |
|---|---|---|
| Windows x64 installer | `npm run pack:exe` then `npm run pack:installer` | `Forge-3.3-windows-x64-setup.exe` |
| Windows x64 portable | `npm run pack:exe` | `Forge-3.3-windows-x64.exe` |
| Linux x64 | `npm run pack:bin -- --target=linux-x64` | `Forge-3.3-linux-x64` |
| macOS arm64 | `npm run pack:bin -- --target=darwin-arm64` | `Forge-3.3-macos-arm64` |
| macOS x64 | `npm run pack:bin -- --target=darwin-x64` | `Forge-3.3-macos-x64` |

With no `--target` the packer builds for its own host. macOS binaries are
ad-hoc signed (Gatekeeper can still ask for approval on a downloaded build —
notarization requires a paid Developer ID). On first launch the Linux binary
checks for WebKitGTK 4.1 and libxdo, then asks the system to install missing
runtime packages through apt, dnf, pacman, or zypper. Without a supported
manager or permission, it prints the packages to install manually instead of
failing with a native-library loader error.

The CI workflow runs on Windows, Linux, and macOS. This checkout does not
include the private `tests/` suite, so `npm test` requires its local test files;
`npm run typecheck` and `npm run build` are available in a clean checkout.
