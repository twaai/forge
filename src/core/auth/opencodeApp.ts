import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

/** The OpenCode app's free tier is served through the app itself: a direct
 *  call to opencode.ai with its Console key is refused ("free tier can only be
 *  used from within OpenCode"). The desktop app ships a CLI that talks to its
 *  local service and can run those models with the app's own credential, so
 *  Forge uses it for the `opencode` gateway — free models only. Paid models
 *  stay on the API-key gateways. */

export function cli_path(): string {
  const explicit = (process.env['OPENCODE_CLI'] || '').trim();
  if (explicit) return explicit;
  const candidates: string[] = [];
  const appdata = (process.env['APPDATA'] || '').trim();
  if (appdata) {
    const root = path.join(appdata, 'ai.opencode.desktop', 'cli');
    try {
      for (const dir of fs.readdirSync(root).sort().reverse()) {
        candidates.push(path.join(root, dir, process.platform === 'win32' ? 'opencode-cli.exe' : 'opencode'));
      }
    } catch { /* the app is not installed here */ }
  }
  candidates.push(path.join(os.homedir(), '.local', 'bin', 'opencode'));
  candidates.push('/usr/local/bin/opencode');
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch { /* try the next one */ }
  }
  return '';
}

export function available(): boolean {
  return Boolean(cli_path());
}

/** Directory of the Forge project/sandbox the current turn works in. OpenCode
    creates its project from the CLI's working directory, so pointing it here
    gives the free gateway its own OpenCode project rooted in Forge's own
    workspace instead of the user's home folder. */
let _project_dir = '';
export function set_project_dir(dir: string): void {
  _project_dir = String(dir ?? '').trim();
}
export function project_dir(): string {
  return _project_dir;
}

/** One OpenCode session per Forge conversation, reused by every turn. The CLI
    creates a new conversation on every `run` unless a session id is given,
    which flooded the OpenCode app with sessions. */
let _session_id = 'ses_forge_gateway';
export function set_session_id(id: string): void {
  const clean = String(id ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  _session_id = clean ? `ses_forge_${clean}` : 'ses_forge_gateway';
}
export function session_id(): string {
  return _session_id;
}

function run(args: string[], timeout_ms = 30000): Promise<string> {
  const cli = cli_path();
  if (!cli) return Promise.reject(new Error('the OpenCode app CLI was not found'));
  return new Promise((resolve, reject) => {
    const child = spawn(cli, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('the OpenCode app did not answer in time'));
    }, timeout_ms);
    child.stdout.on('data', (chunk: Buffer) => { out += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk: Buffer) => { err += chunk.toString('utf8'); });
    child.on('error', (error) => { clearTimeout(timer); reject(error); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(err.trim() || `the OpenCode app exited with code ${code}`));
    });
  });
}

/** Live free chat models from the app's own catalogue: provider `opencode`,
 *  chat type, and zero input/output cost. Paid models are deliberately left
 *  to the API-key gateways. */
export async function models(): Promise<string[]> {
  if (!available()) return [];
  try {
    const raw = await run(['api', 'GET', '/api/model'], 20000);
    const start = raw.search(/[[{]/);
    const end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
    if (start < 0 || end <= start) return [];
    const parsed = JSON.parse(raw.slice(start, end + 1));
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : [];
    const out: string[] = [];
    for (const row of rows as Record<string, any>[]) {
      const id = String(row?.id ?? '').trim();
      const cost = Array.isArray(row?.cost) ? row.cost[0] : null;
      const free = cost && Number(cost.input) === 0 && Number(cost.output) === 0;
      if (!id || row?.providerID !== 'opencode' || row?.type !== 'chat' || row?.enabled === false || !free) continue;
      if (!out.includes(id)) out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

/** Ask the app to answer with one of its free models. The CLI streams JSON
 *  events; only text parts are handed back, so Forge sees ordinary tokens. */
export async function* answer(
  model: string,
  text: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const cli = cli_path();
  if (!cli) throw new Error('the OpenCode app CLI was not found');
  const args = ['run', '-m', `opencode/${model}`, '--format', 'json', '--archived'];
  if (_session_id) args.push('-s', _session_id);
  args.push(text);
  const child = spawn(cli, args, {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
    ...(_project_dir ? { cwd: _project_dir } : {}),
  });
  const abort = (): void => { try { child.kill(); } catch { /* already gone */ } };
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });

  let pending = '';
  let failure = '';
  let emitted = false;
  try {
    for await (const chunk of child.stdout) {
      pending += chunk.toString('utf8');
      let newline: number;
      while ((newline = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, newline).trim();
        pending = pending.slice(newline + 1);
        if (!line) continue;
        let event: Record<string, any>;
        try { event = JSON.parse(line); } catch { continue; }
        if (event['type'] === 'error' ||
            (event['type'] === 'step_finish' && event['part']?.reason === 'error')) {
          failure = String(event['error']?.message ?? event['part']?.error ?? 'the app refused the request');
        }
        if (event['type'] === 'text' && typeof event['part']?.text === 'string') {
          emitted = true;
          yield event['part']['text'] as string;
        }
      }
    }
    const code: number = await new Promise((resolve) => child.on('close', (value) => resolve(value ?? 0)));
    if (!emitted && (failure || code !== 0)) {
      throw new Error(failure || 'the OpenCode app returned no answer');
    }
  } finally {
    signal?.removeEventListener('abort', abort);
    if (!child.killed) abort();
  }
}
