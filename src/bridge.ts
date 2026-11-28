import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import type { BrowserWindow, Webview } from '@webviewjs/webview';

import { expand_home } from './agent/workspace';
import { Forge3Session } from './forge_session';
import * as P from './core/providers';
import { list_skills } from './core/skills';
import { APP_LABEL, APP_VERSION } from './core/version';
import { drawer_label } from './paths';
import { check_for_updates, install_update } from './core/updater';

export interface SkillInfo {
  id: string;
  name: string;
  description: string;
  body: string;
  source: 'bundled' | 'user';
}

export type EventSink = (event: string, payload: Record<string, any>) => void;

export class Api {
  _window: BrowserWindow | null = null;
  _webview: Webview | null = null;
  _session: Forge3Session;

  constructor() {
    this._session = new Forge3Session((event: string, payload: Record<string, any>) => {
      this._emit(event, payload);
    });
  }

  _bind_window(window: BrowserWindow, webview: Webview): void {
    this._window = window;
    this._webview = webview;
  }

  _emit(event: string, payload: Record<string, any>): void {
    const webview = this._webview;
    if (webview === null) return;
    try {
      const frame = `window.forge3Event(${JSON.stringify(event)},${JSON.stringify(payload)})`;
      webview.evaluateScript(frame);
    } catch (error) {
      void error;
    }
  }

  async bootstrap(): Promise<Record<string, any>> {
    /* The probe runs here, before the first model list leaves for the page, so
       the picker is built from usable models instead of showing everything and
       relying on a later repaint. Short budget: this is on the startup path,
       and a slow provider must not hold the window closed. */
    await P.ensure_opencode_catalog();
    await P.refresh_opencode_gateways();
    await P.refresh_api_gateways();
    await this.probe_opencode();
    return {
      state: this._session.get_state(),
      models: this._session.model_choices(),
      sessions: this._session.list_sessions(),
      room: this._session.room_snapshot('forge'),
      backends: this._session.backend_catalog(),
      drawer: drawer_label(),
      version: APP_VERSION,
      label: APP_LABEL,
    };
  }

  /** Stop, settle and save before the process exits. Closing the window used to
      race the last turn: the transcript could reach the screen while its disk
      write was still queued, so an immediate close lost the ending. */
  async shutdown(timeout_seconds = 10): Promise<Record<string, any>> {
    const timeout = Number.isFinite(Number(timeout_seconds))
      ? Math.max(0, Math.min(30, Number(timeout_seconds)))
      : 10;
    try {
      this._session.stop();
    } catch {
      /* stopping is best effort; saving still matters */
    }
    try {
      await this._session.wait_idle(timeout);
    } catch {
      /* an unsettled job must not wedge shutdown */
    }
    try {
      await this._session._autosave();
      return { ok: true, saved: true };
    } catch {
      return { ok: false, saved: false };
    }
  }

  get_state(): Record<string, any> {
    return this._session.get_state();
  }

  unlock(passphrase: string): Record<string, any> {
    return this._session.unlock(passphrase);
  }

  seal_vault(passphrase: string, confirm: string): Record<string, any> {
    return this._session.seal_vault(passphrase, confirm);
  }

  send(text: string, eco_mode?: string, images?: unknown): Record<string, any> {
    return this._session.send('forge', text, eco_mode, images);
  }

  stop(): Record<string, any> {
    return this._session.stop('forge');
  }

  list_sessions(): Record<string, any>[] {
    return this._session.list_sessions();
  }

  new_session(options?: Record<string, any> | null): Record<string, any> {
    return this._session.new_session(options);
  }

  create_project(options?: Record<string, any> | null): Record<string, any> {
    return this._session.create_project(options);
  }

  remove_project(project_id: string): Record<string, any> {
    return this._session.remove_project(String(project_id || ''));
  }

  approve_tool(request_id: string, decision: string): Record<string, any> {
    return this._session.approve_tool(request_id, decision);
  }

  answer_ask_user(request_id: string, text?: string): Record<string, any> {
    return this._session.answer_question(request_id, text);
  }

  read_delivery(name: string): Record<string, any> {
    return this._session.read_delivery(name);
  }

  read_delivery_bundle(): Promise<Record<string, any>> {
    return this._session.read_delivery_bundle();
  }

  load_session(session_id: string): Record<string, any> {
    return this._session.load_session(session_id);
  }

  rename_session(session_id: string, title: string): Record<string, any> {
    return this._session.rename_session(session_id, title);
  }

  delete_session(session_id: string): Record<string, any> {
    return this._session.delete_session(session_id);
  }

  model_choices(): Record<string, any>[] {
    return this._session.model_choices();
  }

  /** Ask OpenCode which of its free models this account may actually use.

      The catalogue says which models are free; only the server knows which of
      them answer. Forge asks in the background, hides the refused models from
      the new picker, and moves a draft off a model that has just been refused
      so an impossible choice does not stay pinned. */
  async probe_opencode(): Promise<Record<string, any>> {
    await P.ensure_opencode_catalog();
    const { probe_free_tier } = await import('./core/auth/opencodeAuth');
    const models = [...(P.BACKENDS['opencode']?.models ?? [])];
    if (!models.length) return { ok: true, probed: 0 };
    const states = await probe_free_tier(models, 8000);
    const usable = states.filter((s) => s.ok).map((s) => s.model);
    const repin = this._session.repin_refused_opencode_model();
    return {
      ok: true,
      probed: states.length,
      usable,
      unusable: states.length - usable.length,
      repinned: Boolean(repin.repinned),
      from: repin.from ?? null,
      to: repin.to ?? null,
      models: this._session.model_choices(),
      state: this._session.get_state(),
    };
  }

  pin_model(backend: string, model: string): Record<string, any> {
    return this._session.pin_model('forge', backend, model);
  }

  backend_catalog(): Record<string, any>[] {
    return this._session.backend_catalog();
  }

  /** Ask every keyed provider for its live model catalogue. Gateways are
   *  skipped: they read their own models through their login. The answer is
   *  persisted so the picker always carries the latest models a provider
   *  offers, even before the next fetch finishes. */
  async fetch_live_models(): Promise<Record<string, any>> {
    return this._session.refresh_live_models();
  }

  update_config(fields: Record<string, any>): Record<string, any> {
    return this._session.update_config(fields);
  }

  save_key(backend: string, key: string): Record<string, any> {
    return this._session.save_key(backend, key);
  }

  async connect_gateway(gateway: string, credential: string): Promise<Record<string, any>> {
    const result = this._session.connect_gateway(gateway, credential);
    if (!result.ok) return result;
    if (gateway === 'vercel-gateway' || gateway === 'cloudflare-gateway') {
      const catalog = await P.refresh_api_gateway_catalog(gateway);
      if (!catalog.ok) {
        this._session.disconnect_gateway(gateway);
        return { ok: false, error: 'No chat models were returned. Check the gateway key, account, and model access.' };
      }
      return { ok: true, state: this._session.get_state(), models: this._session.model_choices() };
    }
    if (gateway !== 'opencode-console' && gateway !== 'opencode-go') return result;
    const catalog = await P.refresh_opencode_console_catalog(gateway);
    if (!catalog.ok) {
      this._session.disconnect_gateway(gateway);
      return {
        ok: false,
        error: 'No models were returned. Check that the key is active and the workspace has Console credits or an OpenCode Go subscription.',
      };
    }
    return { ok: true, state: this._session.get_state(), models: this._session.model_choices() };
  }

  disconnect_gateway(gateway: string): Record<string, any> {
    return this._session.disconnect_gateway(gateway);
  }

  delete_key(backend: string): Record<string, any> {
    return this._session.delete_key(backend);
  }

  /** Return the full skill catalogue for the Settings UI. */
  list_skills(): SkillInfo[] {
    try {
      return list_skills().map(s => ({
        id: s.id,
        name: s.name,
        description: s.description,
        body: s.body,
        source: s.source === 'unknown' ? 'bundled' : s.source
      }));
    } catch (error) {
      console.error('bridge: list_skills failed', error);
      throw error;
    }
  }

  /** Return just the catalogue text for the agent prompt. */
  skill_catalogue(): string {
    const skills = list_skills();
    if (!skills.length) return 'No skills available.';
    return skills.map(s => `- ${s.id}: ${s.name} — ${s.description}`).join('\n');
  }

  /** Delete a user-created skill by id. */
  async delete_skill(id: string): Promise<{ ok: boolean; error?: string }> {
    return this._session.delete_skill(id);
  }

  browse_workspace(target?: string): Record<string, any> {
    const raw = String(target ?? '').trim();
    if (!raw) {
      return { ok: true, path: '', parent: '', folders: [], drives: _drive_roots() };
    }
    const resolved = path.resolve(expand_home(raw));
    let stat;
    try {
      stat = fs.statSync(resolved);
    } catch {
      return { ok: false, error: `folder not found: ${resolved}` };
    }
    if (!stat.isDirectory()) {
      return { ok: false, error: `not a folder: ${resolved}` };
    }
    const folders: Array<Record<string, string>> = [];
    try {
      for (const item of fs.readdirSync(resolved, { withFileTypes: true })) {
        if (!item.isDirectory()) continue;
        if (folders.length >= 300) break;
        folders.push({ name: item.name, path: path.join(resolved, item.name) });
      }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
    folders.sort((a, b) => String(a['name']).toLowerCase() < String(b['name']).toLowerCase() ? -1 : 1);
    const parent = path.dirname(resolved);
    return {
      ok: true,
      path: resolved,
      parent: parent === resolved ? '' : parent,
      folders,
      drives: _drive_roots(),
    };
  }

  minimize(): Record<string, any> {
    if (this._window === null) return { ok: false, error: 'window is not ready' };
    this._window.setMinimized(true);
    return { ok: true };
  }

  toggle_maximize(): Record<string, any> {
    if (this._window === null) return { ok: false, error: 'window is not ready' };
    const window = this._window;
    const maximized = window.isMaximized();
    window.setMaximized(!maximized);
    return { ok: true, maximized: !maximized };
  }

  drag_by(dx: number, dy: number): Record<string, any> {
    if (this._window === null) return { ok: false, error: 'window is not ready' };
    const step_x = Number(dx);
    const step_y = Number(dy);
    if (!Number.isFinite(step_x) || !Number.isFinite(step_y)) return { ok: false, error: 'bad drag delta' };
    if (this._window.isMaximized() || this._window.fullscreen !== null) return { ok: true, moved: false };
    const position = this._window.getPosition(true);
    this._window.setPosition(position.x + step_x, position.y + step_y, true);
    return { ok: true, moved: true };
  }

  close(): Record<string, any> {
    if (this._window === null) return { ok: false, error: 'window is not ready' };
    this._window.close();
    return { ok: true };
  }

  check_for_updates(): Promise<Record<string, unknown>> {
    return check_for_updates();
  }

  install_update(tag: string): Promise<Record<string, unknown>> {
    return install_update(String(tag || ''));
  }

  /** Test a local llama.cpp model by running a quick inference. */
  async test_local_model(opts: {
    model_path: string;
    ctx_size: number;
    threads: number;
    gpu_layers: number;
    mmap: boolean;
    mlock: boolean;
    extra_args: string;
    llama_cpp_bin?: string;
  }): Promise<Record<string, any>> {
    return this._session.test_local_model(opts);
  }
}

function _drive_roots(): Array<Record<string, string>> {
  const out: Array<Record<string, string>> = [];
  const home = os.homedir();
  if (home) {
    out.push({ name: `Home (${path.basename(home)})`, path: home });
  }
  if (process.platform === 'win32') {
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const root = `${letter}:\\`;
      try {
        if (fs.statSync(root).isDirectory()) {
          out.push({ name: root, path: root });
        }
      } catch {
        void 0;
      }
    }
  } else if (home) {
    /* one extra root beside home, so the picker is not a single row */
    out.push({ name: 'Filesystem root (/)', path: '/' });
  }
  return out;
}
