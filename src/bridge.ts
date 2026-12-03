import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFile } from 'node:child_process';

import type { BrowserWindow, Webview } from '@webviewjs/webview';

import { expand_home } from './agent/workspace';
import { Forge3Session } from './forge_session';
import * as P from './core/providers';
import * as opencodeApp from './core/auth/opencodeApp';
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

/* Windows PowerShell's FolderBrowserDialog is the old tree picker. The shell's
   IFileOpenDialog with FOS_PICKFOLDERS is the Explorer-style picker users
   expect, and it is compiled here so the app needs no extra DLL. */
const FOLDER_PICKER_SCRIPT = String.raw`$ErrorActionPreference = 'Stop'
$source = @'
using System;
using System.Runtime.InteropServices;

namespace ForgeDialogs
{
    [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")]
    internal class FileOpenDialog { }

    [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IFileOpenDialog
    {
        [PreserveSig] int Show(IntPtr hwndOwner);
        void SetFileTypes(uint cFileTypes, IntPtr rgFilterSpec);
        void SetFileTypeIndex(uint iFileType);
        void GetFileTypeIndex(out uint piFileType);
        void Advise(IntPtr pfde, out uint pdwCookie);
        void Unadvise(uint dwCookie);
        void SetOptions(uint fos);
        void GetOptions(out uint pfos);
        void SetDefaultFolder(IShellItem psi);
        void SetFolder(IShellItem psi);
        void GetFolder(out IShellItem ppsi);
        void GetCurrentSelection(out IShellItem ppsi);
        void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string pszName);
        void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string pszName);
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string pszTitle);
        void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string pszText);
        void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string pszLabel);
        void GetResult(out IShellItem ppsi);
        void AddPlace(IShellItem psi, int fdap);
        void SetDefaultExtension([MarshalAs(UnmanagedType.LPWStr)] string pszDefaultExtension);
        void Close(int hr);
        void SetClientGuid(ref Guid guid);
        void ClearClientData();
        void SetFilter(IntPtr pFilter);
        void GetResults(out IShellItemArray ppenum);
        void GetSelectedItems(out IShellItemArray ppsai);
    }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IShellItem
    {
        void BindToHandler(IntPtr pbc, ref Guid bhid, ref Guid riid, out IntPtr ppv);
        void GetParent(out IShellItem ppsi);
        void GetDisplayName(uint sigdnName, [MarshalAs(UnmanagedType.LPWStr)] out string ppszName);
        void GetAttributes(uint sfgaoMask, out uint psfgaoAttribs);
        void Compare(IShellItem psi, uint hint, out int piOrder);
    }

    [ComImport, Guid("b63ea76d-1f85-456f-a19c-48159efa858b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IShellItemArray
    {
        void BindToHandler(IntPtr pbc, ref Guid bhid, ref Guid riid, out IntPtr ppvOut);
        void GetPropertyStore(int flags, ref Guid riid, out IntPtr ppv);
        void GetPropertyDescriptionList(IntPtr keyType, ref Guid riid, out IntPtr ppv);
        void GetAttributes(int attribFlags, uint sfgaoMask, out uint psfgaoAttribs);
        void GetCount(out uint pdwNumItems);
        void GetItemAt(uint dwIndex, out IShellItem ppsi);
        void EnumItems(out IntPtr ppenumShellItems);
    }

    public static class FolderPicker
    {
        private const uint FOS_PICKFOLDERS = 0x00000020;
        private const uint FOS_FORCEFILESYSTEM = 0x00000040;
        private const uint SIGDN_FILESYSPATH = 0x80058000;

        [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
        private static extern void SHCreateItemFromParsingName(
            [MarshalAs(UnmanagedType.LPWStr)] string pszPath,
            IntPtr pbc,
            [MarshalAs(UnmanagedType.LPStruct)] Guid riid,
            out IShellItem ppv);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        public static string ShowDialog(string title, string initialDir)
        {
            IFileOpenDialog dialog = null;
            try
            {
                dialog = (IFileOpenDialog)new FileOpenDialog();
                dialog.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM);
                if (!string.IsNullOrEmpty(title)) dialog.SetTitle(title);
                if (!string.IsNullOrEmpty(initialDir) && System.IO.Directory.Exists(initialDir))
                {
                    IShellItem initialFolder;
                    SHCreateItemFromParsingName(initialDir, IntPtr.Zero, typeof(IShellItem).GUID, out initialFolder);
                    if (initialFolder != null) dialog.SetFolder(initialFolder);
                }
                if (dialog.Show(GetForegroundWindow()) != 0) return null;
                IShellItem result;
                dialog.GetResult(out result);
                string path;
                result.GetDisplayName(SIGDN_FILESYSPATH, out path);
                return path;
            }
            catch
            {
                return null;
            }
            finally
            {
                if (dialog != null) Marshal.ReleaseComObject(dialog);
            }
        }
    }
}
'@
Add-Type -TypeDefinition $source -Language CSharp
$initial = $env:FORGE_PROJECT_FOLDER
$result = [ForgeDialogs.FolderPicker]::ShowDialog('Choose a project folder', $initial)
if ($result) { [Console]::Write([Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($result))) }
`;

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
      /* The UI restores the open conversation from here. The forge room holds
         prompt work; a plain chat lives in `plain_chat`, so booting from the
         room alone is what used to leave a reopened chat looking empty. */
      session: this._session._public_session_payload(),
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
    const { probe_free_tier, key_kind } = await import('./core/auth/opencodeAuth');
    const models = [...(P.BACKENDS['opencode']?.models ?? [])];
    if (!models.length) return { ok: true, probed: 0 };
    /* No probe for the app's own free tier: its catalogue is the authority,
       and probing by paid key would spend credits just to build a picker. */
    const states = opencodeApp.available() ? [] : key_kind() === 'console' ? [] : await probe_free_tier(models, 8000);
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
    const result = await this._session.connect_gateway(gateway, credential);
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

  async pick_folder_native(initialPath?: string): Promise<Record<string, any>> {
    if (process.platform !== 'win32') {
      return { ok: false, unsupported: true };
    }

    const script = FOLDER_PICKER_SCRIPT;
    const candidate = String(initialPath ?? '').trim();

    try {
      const stdout = await new Promise<string>((resolve, reject) => {
        execFile(
          'powershell.exe',
          ['-NoLogo', '-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-Command', script],
          {
            windowsHide: true,
            env: { ...process.env, FORGE_PROJECT_FOLDER: candidate },
            maxBuffer: 1024 * 1024,
          },
          (error, output, stderr) => {
            if (error) {
              reject(new Error(String(stderr || error.message).trim()));
              return;
            }
            resolve(String(output || '').trim());
          },
        );
      });
      if (!stdout) return { ok: false, cancelled: true };
      const selected = Buffer.from(stdout, 'base64').toString('utf8').trim();
      if (!selected || !fs.statSync(selected).isDirectory()) {
        return { ok: false, error: 'The selected location is not a folder.' };
      }
      return { ok: true, path: selected };
    } catch (error) {
      /* The raw PowerShell failure includes the whole -Command script. Keep it
         in the log and hand the page a short reason it can recover from. */
      console.error('pick_folder_native failed:', error);
      return {
        ok: false,
        native_failed: true,
        error: 'The system folder picker could not open.',
      };
    }
  }

  async pick_file_native(initialPath?: string): Promise<Record<string, any>> {
    if (process.platform !== 'win32') {
      return { ok: false, unsupported: true };
    }

    const script = [
      "$ErrorActionPreference = 'Stop'",
      'Add-Type -AssemblyName System.Windows.Forms',
      '$dialog = New-Object System.Windows.Forms.OpenFileDialog',
      "$dialog.Title = 'Choose a model file'",
      "$dialog.Filter = 'GGUF models (*.gguf;*.dduf)|*.gguf;*.dduf|All files (*.*)|*.*'",
      '$dialog.CheckFileExists = $true',
      '$dialog.CheckPathExists = $true',
      '$dialog.Multiselect = $false',
      '$dialog.RestoreDirectory = $true',
      '$initial = $env:FORGE_MODEL_FILE',
      'if ($initial) {',
      '  if ([System.IO.File]::Exists($initial)) {',
      '    $dialog.InitialDirectory = [System.IO.Path]::GetDirectoryName($initial)',
      '    $dialog.FileName = [System.IO.Path]::GetFileName($initial)',
      '  } elseif ([System.IO.Directory]::Exists($initial)) {',
      '    $dialog.InitialDirectory = $initial',
      '  }',
      '}',
      'if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Write([Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($dialog.FileName))) }',
      '$dialog.Dispose()',
    ].join('; ');
    const candidate = String(initialPath ?? '').trim();

    try {
      const stdout = await new Promise<string>((resolve, reject) => {
        execFile(
          'powershell.exe',
          ['-NoLogo', '-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-Command', script],
          {
            windowsHide: true,
            env: { ...process.env, FORGE_MODEL_FILE: candidate },
            maxBuffer: 1024 * 1024,
          },
          (error, output, stderr) => {
            if (error) {
              reject(new Error(String(stderr || error.message).trim()));
              return;
            }
            resolve(String(output || '').trim());
          },
        );
      });
      if (!stdout) return { ok: false, cancelled: true };
      const selected = Buffer.from(stdout, 'base64').toString('utf8').trim();
      if (!selected || !fs.statSync(selected).isFile()) {
        return { ok: false, error: 'The selected location is not a model file.' };
      }
      return { ok: true, path: selected };
    } catch (error) {
      console.error('pick_file_native failed:', error);
      return {
        ok: false,
        native_failed: true,
        error: 'The system file picker could not open.',
      };
    }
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
