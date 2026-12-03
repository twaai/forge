import * as fs from 'node:fs';
import * as path from 'node:path';
import { forge_dir } from '../../paths';
import { writePrivateFile } from '../secretFiles';

/** Gateways whose credential lives in another app (the Codex CLI, the OpenCode
 *  app) or falls back to a shared key cannot be disconnected by deleting a
 *  Forge-owned file: the login is still there and the next read says
 *  "connected" again. That made the Disconnect button look broken.
 *
 *  This file records the gateways the reader switched off. Forge then stops
 *  reading their credential — without deleting `~/.codex/auth.json` or the
 *  OpenCode login, which belong to those other apps — so the gateway can be
 *  disconnected and reconnected at will. */

function file(): string {
  return path.join(forge_dir(), 'keys', 'gateways-off.json');
}

function read(): string[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
  } catch {
    return [];
  }
}

function write(ids: string[]): void {
  const unique = [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))];
  try {
    if (!unique.length) {
      fs.rmSync(file(), { force: true });
      return;
    }
    writePrivateFile(file(), JSON.stringify(unique));
  } catch {
    /* losing the marker is not worth breaking the settings screen over */
  }
}

/** true when the reader disconnected this gateway in Forge */
export function is_disabled(id: string): boolean {
  return read().includes(String(id ?? '').trim());
}

/** remember that the reader switched this gateway off */
export function disable(id: string): void {
  const name = String(id ?? '').trim();
  if (!name) return;
  write([...read(), name]);
}

/** the reader asked for this gateway again: let its credential be read */
export function enable(id: string): void {
  const name = String(id ?? '').trim();
  if (!name) return;
  write(read().filter((item) => item !== name));
}
