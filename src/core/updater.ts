import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { APP_VERSION } from './version';

const RELEASE_API = 'https://api.github.com/repos/twaai/Forge-3.3/releases?per_page=1';
const RELEASE_PAGE = 'https://github.com/twaai/Forge-3.3/releases';
const MAX_ASSET_BYTES = 500 * 1024 * 1024;

interface ReleaseAsset { name: string; size: number; browser_download_url: string }
interface ReleaseInfo { tag_name: string; html_url?: string; assets?: ReleaseAsset[]; draft?: boolean; prerelease?: boolean }
const INSTALLED_RELEASE_MARKER = path.join(path.dirname(process.execPath), '.forge-installed-release-tag.txt');

function semver(value: string): number[] | null {
  const match = value.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return match ? match.slice(1, 4).map(Number) : null;
}

function newer(latest: string, current: string): boolean {
  const a = semver(latest); const b = semver(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; }
  return false;
}

function update_available(tag: string): boolean {
  if (semver(tag)) return newer(tag, APP_VERSION);
  let installedTag = '';
  try { installedTag = fs.readFileSync(INSTALLED_RELEASE_MARKER, 'utf8').trim(); } catch { /* no test release installed yet */ }
  return tag !== installedTag;
}

function targetAsset(): string | null {
  if (process.platform === 'win32' && process.arch === 'x64') return 'windows-x64.exe';
  if (process.platform === 'darwin' && process.arch === 'arm64') return 'macos-arm64';
  if (process.platform === 'darwin' && process.arch === 'x64') return 'macos-x64';
  if (process.platform === 'linux' && process.arch === 'x64') return 'linux-x64';
  return null;
}

function isStandaloneBuild(): boolean {
  try {
    if (typeof require === 'function') {
      const sea = require('node:sea') as { isSea?: () => boolean };
      return Boolean(sea?.isSea?.()) && !path.basename(process.execPath).toLowerCase().includes('node');
    }
  } catch { /* normal Node runtime */ }
  return false;
}

async function latestRelease(): Promise<ReleaseInfo> {
  const response = await fetch(RELEASE_API, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': `Forge/${APP_VERSION}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const releases = await response.json() as ReleaseInfo[];
  const data = Array.isArray(releases) ? releases[0] : undefined;
  if (!data || !String(data.tag_name || '').trim() || data.draft) {
    throw new Error('GitHub returned an invalid release.');
  }
  return data;
}

export async function check_for_updates(): Promise<Record<string, unknown>> {
  const release = await latestRelease();
  const tag = release.tag_name.replace(/^v/i, '');
  return {
    ok: true, currentVersion: APP_VERSION, latestVersion: tag,
    hasUpdate: update_available(tag), releaseUrl: release.html_url || RELEASE_PAGE,
    asset: targetAsset(), canInstall: isStandaloneBuild(),
  };
}

function psQuote(value: string): string { return `'${value.replace(/'/g, "''")}'`; }
function shQuote(value: string): string { return `'${value.replace(/'/g, "'\\''")}'`; }

/** Download the matching official GitHub binary, then arrange a replacement after this process exits. */
export async function install_update(expectedTag: string): Promise<Record<string, unknown>> {
  const release = await latestRelease();
  const tag = release.tag_name.replace(/^v/i, '');
  if (tag !== expectedTag.replace(/^v/i, '') || !update_available(tag)) {
    return { ok: false, error: 'The release changed since the last check. Check for updates again.' };
  }
  const suffix = targetAsset();
  if (!suffix) return { ok: false, error: `Forge does not publish a binary for ${process.platform}/${process.arch} yet.` };
  const stableName = semver(tag) ? `forge-${tag.split('.').slice(0, 2).join('.')}-${suffix}`.toLowerCase() : '';
  const asset = release.assets?.find(item => item.name.toLowerCase() === stableName) ||
    release.assets?.find(item => /^forge[-_]/i.test(item.name) && item.name.toLowerCase().includes(suffix.toLowerCase()));
  if (!asset || !/^https:\/\/github\.com\//i.test(asset.browser_download_url) || asset.size <= 0 || asset.size > MAX_ASSET_BYTES) {
    return { ok: false, error: `No Forge release asset was found for ${suffix}. Check the release assets on GitHub.` };
  }
  const exe = process.execPath;
  /* Source/development runs have no standalone Forge executable to replace. */
  if (!isStandaloneBuild()) {
    return { ok: false, error: 'Automatic updates are available in installed builds. Download the latest release from GitHub.' };
  }

  const response = await fetch(asset.browser_download_url, { headers: { 'user-agent': `Forge/${APP_VERSION}` }, signal: AbortSignal.timeout(120000) });
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length !== asset.size || bytes.length > MAX_ASSET_BYTES) throw new Error('The download is incomplete or has an unexpected size.');
  const dir = path.dirname(exe);
  const staged = path.join(dir, `.forge-update-${process.pid}${process.platform === 'win32' ? '.exe' : ''}`);
  const helper = path.join(os.tmpdir(), `forge-update-${process.pid}${process.platform === 'win32' ? '.ps1' : '.sh'}`);
  const marker = INSTALLED_RELEASE_MARKER;
  fs.writeFileSync(staged, bytes, { mode: 0o755, flag: 'wx' });
  if (process.platform === 'win32') {
    const script = `$ErrorActionPreference = 'Stop'\n$pidToWait = ${process.pid}\n$old = ${psQuote(exe)}\n$new = ${psQuote(staged)}\ntry { Wait-Process -Id $pidToWait -ErrorAction SilentlyContinue; Move-Item -LiteralPath $new -Destination $old -Force; Set-Content -LiteralPath ${psQuote(marker)} -Value ${psQuote(tag)} -NoNewline; Start-Process -FilePath $old } catch { Add-Content -LiteralPath ${psQuote(path.join(os.tmpdir(), 'forge-update-error.log'))} -Value $_.Exception.Message }\n`;
    fs.writeFileSync(helper, script, 'utf8');
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', helper], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
  } else {
    const script = `#!/bin/sh\nwhile kill -0 ${process.pid} 2>/dev/null; do sleep 1; done\nif mv -f ${shQuote(staged)} ${shQuote(exe)}; then\n  chmod 755 ${shQuote(exe)}\n  printf '%s' ${shQuote(tag)} > ${shQuote(marker)}\n  ${shQuote(exe)} >/dev/null 2>&1 &\nfi\n`;
    fs.writeFileSync(helper, script, { mode: 0o700 });
    const child = spawn('/bin/sh', [helper], { detached: true, stdio: 'ignore' });
    child.unref();
  }
  return { ok: true, version: tag, restart: true, target: pathToFileURL(exe).href };
}
