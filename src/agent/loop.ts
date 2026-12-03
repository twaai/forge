import * as fs from 'node:fs';
import * as os from 'node:os';

import * as hold from '../core/hold';
import { clamp_effort, resolve_max_output_tokens } from '../core/providers';
import { APP_LABEL } from '../core/version';
import type { Client } from '../core/providers';
import type { ChatMessage, ForgeConfig, ToolCall, ToolDef } from '../core/types';

import { Workspace } from './workspace';
import { list_skills } from '../core/skills';
import { agent_tools, run_tool } from './tools';

export const MAX_AGENT_STEPS = 50;

function isAbortLike(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === 'AbortError' || /abort/i.test(error.message);
}

export interface AgentHooks {
  is_stopped(): boolean;
  phase(payload: Record<string, any>): void;
  trace?(entry: AgentTraceEntry): void;
  notice?(message: string): void;
  /** the model text as it arrives, so a long reasoning turn never looks dead */
  delta?(text: string): void;
  /** the reasoning as it arrives, so it can sit where it happened */
  reasoning?(text: string): void;
  ask_permission?(request: { kind: 'shell' | 'web'; detail: string }): Promise<string>;
  ask_user?(question: string, options?: string[]): Promise<string>;
}

/* one persistent row per agent move: steps stay visible and every tool
   call can be unfolded to its arguments and result, Claude-Code style */
export interface AgentTraceEntry {
  kind: 'step' | 'tool' | 'result';
  id: number;
  label: string;
  detail?: string;
  /** full shell output, revealed only when the Shell row is opened */
  output?: string;
  /** file a write touched, for the "+8 -5" stat on its row */
  file?: string;
  added?: number;
  removed?: number;
  created?: boolean;
}

export interface AgentParams {
  config: ForgeConfig;
  history: ChatMessage[];
  model: string;
  dialect: string;
  max_tokens: number;
  open_client(): Client;
  hooks: AgentHooks;
  /** the Forge identity, prepended so an agent turn sounds like the rest of
      the app instead of a generic tool bot */
  identity?: string;
  /** extra system guidance appended to the built prompt (chat tone, …) */
  system_note?: string;
  /** what earlier turns in this session already established about the
      workspace, so the model does not re-read the whole folder every turn */
  known?: WorkspaceObservation[];
}

export interface AgentResult {
  text: string;
  client: Client;
  steps: number;
  used_tools: string[];
  usage: { input: number; output: number };
  /** What this turn already established about the workspace: the files it read,
      the folders it listed, what it wrote. The next turn is handed this so it
      starts from what is already known instead of re-reading the whole folder. */
  observed?: WorkspaceObservation[];
}

/** One durable fact about the workspace, small enough to keep in context:
    a file's shape, not its whole body. */
export interface WorkspaceObservation {
  kind: 'read' | 'list' | 'write' | 'search' | 'other';
  /** the path, relative to the workspace root */
  target: string;
  /** one line: line count, entry count, or what the write did */
  detail: string;
}

const OBSERVATION_MAX = 60;

export function observations_line(notes: readonly WorkspaceObservation[]): string {
  if (!notes.length) return '';
  const rows = notes.map((note) => `- ${note.kind} ${note.target}${note.detail ? ` (${note.detail})` : ''}`);
  return [
    '',
    'ALREADY KNOWN ABOUT THIS WORKSPACE',
    'You have already inspected these earlier in this session. Reuse that knowledge',
    'instead of reading them again; re-read only after you change a file yourself.',
    ...rows,
  ].join('\n');
}

function observe(list: WorkspaceObservation[], note: WorkspaceObservation): void {
  const at = list.findIndex(
    (entry) => entry.kind === note.kind && entry.target === note.target,
  );
  if (at >= 0) list.splice(at, 1);
  list.push(note);
  /* the oldest facts go first: a stale listing is worth less than the shape of
     something the session is still working on */
  while (list.length > OBSERVATION_MAX) list.shift();
}

function note_from_result(tool: string, args: Record<string, any>, result: string): WorkspaceObservation | null {
  const clean = String(result ?? '').trim();
  const target = String(args['path'] ?? args['query'] ?? '').trim();
  if (tool === 'list_files') {
    /* the list tool answers one "file path" or "dir  path" row per line */
    const count = clean.split('\n').filter((line) => /^(file|dir)\s+/.test(line.trim())).length;
    return { kind: 'list', target: target || '.', detail: `${count || 1} entries listed` };
  }
  if (tool === 'read_file') {
    /* the read tool answers "<path> · N lines · offset …" */
    const lines = /·\s*(\d+)\s*lines/.exec(clean);
    return { kind: 'read', target, detail: lines ? `${lines[1]} lines` : 'read' };
  }
  if (tool === 'write_file' || tool === 'replace_in_file') {
    return { kind: 'write', target, detail: clean.split('\n')[0].slice(0, 90) };
  }
  if (tool === 'search_files') {
    const match = /(\d+) match/.exec(clean);
    return { kind: 'search', target: target || '.', detail: match ? `${match[1]} matches` : 'searched' };
  }
  return null;
}

export function agent_enabled(config: ForgeConfig): boolean {
  return Boolean(config['agent_enabled']) && String(config['workspace'] ?? '').trim() !== '';
}

export function workspace_error(config: ForgeConfig): string | null {
  const folder = String(config['workspace'] ?? '').trim();
  if (!folder) return 'no workspace folder is set';
  if (!Workspace.open(folder)) return `workspace folder not found: ${folder}`;
  return null;
}

export function build_system(workspace: Workspace, config: ForgeConfig, tools: ToolDef[]): string {
  const shell = config['agent_shell'] ? 'allowed without asking' : 'ask the user first';
  const web = config['agent_web'] ? 'allowed without asking' : 'ask the user first';
  const names = tools.map((tool) => tool.name).join(', ');
  const skills = list_skills();
  const skills_block = skills.length
    ? ['SKILLS', skills.map(s => `  ${s.id}: ${s.description}`).join('\n'), ''].join('\n')
    : '';
  return [
    `You are ${APP_LABEL}, a coding agent working inside a workspace folder on the user's computer.`,
    'Your job is to COMPLETE THE USER\'S TASK FULLY. Do not stop until the task is done.',
    'You have powerful tools: use them AGGRESSIVELY. Read, write, search, run commands, search the web — whatever it takes.',
    '',
    'WORKSPACE',
    workspace.summary(),
    '',
    `host: ${process.platform} · shell: ${shell} · web: ${web}`,
    `tools: ${names}`,
    skills_block,
    'RULES',
    '- Paths are always relative to the workspace root. Never use absolute paths or "..".',
    '- USE TOOLS AGGRESSIVELY. Do not guess — read, search, run commands, write files. ACT.',
    '- When a tool fails, FIX THE ISSUE AND RETRY. Do not give up. Errors are information, not stop signals.',
    '- Read a file before rewriting it, unless you wrote it earlier in this turn.',
    '- Files listed under ALREADY KNOWN were inspected earlier in this session: use that instead of reading them again.',
    '- Keep edits minimal and leave the workspace in a working state.',
    '- A tool reply starting with "error:" means the arguments were wrong — correct them, do not repeat the same call.',
    '- When only the user can decide (a choice, credentials, confirmation), ask them with ask_user instead of guessing.',
    '- Ask a question once. If the answer says the user passed on it, take that as the answer: pick the sensible default yourself, say what you chose, and never ask it again.',
    '- Real files are the deliverable: create them with write_file instead of pasting long code into the chat.',
    '- You can hand over a whole project as one archive with make_zip — use it when the result spans several files.',
    '- When the job is done, answer with a short summary: files changed, commands run, what is left.',
    '- Answer in the language the user wrote in.',
    '',
    'PERSISTENCE: Do not stop after one tool call. Do not stop after an error. Keep going until the user\'s request is COMPLETELY satisfied. If a build fails, read the error, fix it, and rebuild. If a command times out, run it again with a longer timeout. The user asked for a result — deliver it.',
    '',
    'STEP BUDGET: You have up to 50 tool calls in this turn. Use them. Chain tools continuously — a shell command that returns is NOT a reason to stop. Read its output, decide the next command, and call run_command again. Only answer the user when the task is DONE.',
    '',
    'TOOL CHAINING: After EVERY tool result, decide what you need next and CALL ANOTHER TOOL IMMEDIATELY. Do not write a text response just because a tool returned — only answer the user when the task is DONE. A shell command that returns is NOT a reason to stop; read its output, decide the next command, and call run_command again. Chain tools until the task is DONE.',
  ].join('\n');
}

const parse_args = (call: ToolCall): { args: Record<string, any>; error: string } => {
  const raw = String(call.arguments ?? '').trim();
  if (!raw) return { args: {}, error: '' };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { args: {}, error: 'arguments must be a JSON object' };
    }
    return { args: parsed as Record<string, any>, error: '' };
  } catch (error) {
    return { args: {}, error: `invalid JSON arguments: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const is_tool_finish = (reason: string | null): boolean =>
  reason === 'tool_calls' || reason === 'tool_use' || reason === 'function_call';

export async function run_agent_turn(params: AgentParams): Promise<AgentResult> {
  const stop = new AbortController();
  const stop_check = setInterval(() => {
    if (params.hooks.is_stopped() && !stop.signal.aborted) {
      stop.abort(new Error('stopped'));
    }
  }, 250);
  try {
    return await run_agent_turn_inner(params, stop.signal);
  } finally {
    clearInterval(stop_check);
  }
}

async function run_agent_turn_inner(params: AgentParams, signal: AbortSignal): Promise<AgentResult> {
  const folder = String(params.config['workspace'] ?? '').trim();
  const workspace = Workspace.open(folder);
  if (!workspace) {
    throw new Error(`workspace folder not found: ${folder || '(not set)'}`);
  }
  if (params.dialect === 'codex') {
    throw new Error('agent tools need an OpenAI-compatible or Anthropic backend — pick another model in Settings → Models');
  }
  const tools = agent_tools(params.config);
  const identity = String(params.identity || '').trim();
  const system = (identity ? `${identity}\n\n` : '') + build_system(workspace, params.config, tools) +
    observations_line(params.known ?? []) +
    (String(params.system_note || '').trim() ? `\n\n${String(params.system_note).trim()}` : '');
  const messages: ChatMessage[] = [...(params.history ?? [])];
  const client = params.open_client();
  const usage = { input: 0, output: 0 };
  /* every stream resets the client's last reading, so the turn total is
     summed here — reading once at the end would keep only the last step */
  const take_usage = (): void => {
    const reading = client.last_usage();
    usage.input += Math.trunc(Number(reading?.input_tokens) || 0);
    usage.output += Math.trunc(Number(reading?.output_tokens) || 0);
  };
  /* a throwing UI listener must never kill the turn */
  const safe_phase = (payload: Record<string, any>): void => {
    try {
      params.hooks.phase(payload);
    } catch {
      /* the turn continues; the phase update is best effort */
    }
  };
  let trace_id = 0;
  const safe_trace = (
    kind: 'step' | 'tool' | 'result',
    label: string,
    detail?: string,
    id?: number,
    extra?: Partial<AgentTraceEntry>,
  ): void => {
    const hook = params.hooks.trace;
    if (!hook) return;
    try {
      hook({ kind, id: id ?? ++trace_id, label, detail: detail ?? '', ...(extra ?? {}) });
    } catch {
      /* trace is best effort, like phase */
    }
  };

  /* the stat on a file row: count the lines that appeared and disappeared, so
     the reader sees "+8 -5" instead of trusting the word "wrote". The raw
     bytes are read, not Workspace.read, which prefixes line numbers and would
     make every line look rewritten. */
  const read_lines = (relative: string): string[] | null => {
    try {
      return fs.readFileSync(workspace.resolve(relative), 'utf8').replace(/\r\n/g, '\n').split('\n');
    } catch {
      return null;
    }
  };

  const WRITE_TOOLS = new Set(['write_file', 'replace_in_file']);

  const write_stat = (
    name: string,
    args: Record<string, any>,
    before: string[] | null,
  ): Partial<AgentTraceEntry> => {
    if (!WRITE_TOOLS.has(name)) return {};
    const file = String(args['path'] ?? '').trim();
    if (!file) return {};
    const after = read_lines(file);
    if (!after) return { file };
    const counts = new Map<string, number>();
    for (const line of before ?? []) counts.set(line, (counts.get(line) || 0) + 1);
    let added = 0;
    for (const line of after) {
      const left = counts.get(line) || 0;
      if (left > 0) counts.set(line, left - 1);
      else added += 1;
    }
    let removed = 0;
    for (const left of counts.values()) removed += left;
    return { file, added, removed, created: !before };
  };
  /* the one thing worth showing on a tool row: the query, the command, the
     path. Raw JSON on a row is noise, so it never reaches the reader unless
     nothing better exists. */
  const TOOL_TARGETS: Record<string, string[]> = {
    web_search: ['query'],
    web_fetch: ['url'],
    run_command: ['command'],
    list_files: ['path'],
    read_file: ['path'],
    search_files: ['query'],
    make_zip: ['output'],
  };

  const tool_target = (name: string, args: Record<string, any>): string => {
    const path_value = String(args['path'] ?? '').trim();
    if ((name === 'read_file' || name === 'write_file' || name === 'replace_in_file') && path_value) {
      return path_value;
    }
    for (const key of TOOL_TARGETS[name] || []) {
      const value = String(args[key] ?? '').trim();
      if (value) return value.replace(/\s+/g, ' ').slice(0, 160);
    }
    if (path_value) return path_value;
    return '';
  };

  const short_args = (args: Record<string, any>): string => {
    try {
      const raw = JSON.stringify(args);
      return raw.length > 400 ? `${raw.slice(0, 400)}…` : raw;
    } catch {
      return '';
    }
  };
  const short_result = (text: string): string => {
    const clean = String(text ?? '').trim();
    return clean.length > 1500 ? `${clean.slice(0, 1500)}\n… [trace truncated]` : clean;
  };
  /* the budget follows the model, not a fixed number */
  const max_tokens = await resolve_max_output_tokens(client, params.model, params.max_tokens);
  const temperature = Number(params.config['temp'] ?? 0.9);
  const top_p = Number(params.config['top_p'] ?? 1);
  const used: string[] = [];
  const observed: WorkspaceObservation[] = [...(params.known ?? [])];
  let answer = '';
  let steps = 0;
  /* the model only gets a level it can honour — a moved level is reported
     once, before the first turn, in plain words */
  const effort = clamp_effort(params.model, params.config['reasoning_effort']);
  if (effort.message && params.hooks.notice) params.hooks.notice(effort.message);

  for (let step = 0; step < MAX_AGENT_STEPS; step += 1) {
    if (params.hooks.is_stopped()) break;
    steps = step + 1;
    safe_phase({
      phase: 'thinking',
      label: step === 0 ? 'reading the request' : `step ${step + 1}`,
    });
    const raw: string[] = [];
    try {
      const source = client.stream(params.model, system, messages, max_tokens, temperature, false, top_p, tools, signal, effort.level);
      client.on_reasoning = (text) => {
        try {
          params.hooks.reasoning?.(text);
        } catch {
          /* a listener that throws must not end the turn */
        }
      };
      for await (const piece of source) {
        if (params.hooks.is_stopped()) break;
        const chunk = String(piece);
        raw.push(chunk);
        /* the text lands in the chat while it is still being written, so a
           max-effort turn shows its work instead of a frozen status line */
        if (chunk) params.hooks.delta?.(chunk);
      }
    } catch (error) {
      take_usage();
      if (!params.hooks.is_stopped() && !isAbortLike(error)) throw error;
      break;
    }
    take_usage();
    const text = raw.join('');
    const calls = client.last_tool_calls();
    if (params.hooks.is_stopped()) break;
    if (!calls.length) {
      answer = is_tool_finish(client.last_finish_reason()) && !text.trim() ? '' : text;
      break;
    }
    const assistant: ChatMessage = { role: 'assistant', content: text };
    assistant.tool_calls = calls.map((call, index) => ({
      id: call.id || `call_step${step}_${index}`,
      name: call.name,
      arguments: call.arguments || '{}',
    }));
    messages.push(assistant);
    for (const call of assistant.tool_calls as ToolCall[]) {
      if (params.hooks.is_stopped()) break;
      const parsed = parse_args(call);
      safe_phase({
        phase: 'thinking',
        label: parsed.error ? call.name : tool_target(call.name, parsed.args) || call.name,
      });
      let result: string;
      if (parsed.error) {
        result = `error: ${parsed.error}`;
      } else {
        const tid = ++trace_id;
        const target = String(parsed.args['path'] ?? '').trim();
        const before = WRITE_TOOLS.has(call.name) && target ? read_lines(target) : null;
        const shown = tool_target(call.name, parsed.args);
        safe_trace(
          'tool',
          call.name,
          shown || short_args(parsed.args),
          tid,
          target ? { file: target } : undefined,
        );
        result = await run_tool(call.name, parsed.args, {
          workspace,
          config: params.config,
          signal,
          ask_permission: params.hooks.ask_permission
            ? (request) => params.hooks.ask_permission!(request)
            : undefined,
          ask_question: params.hooks.ask_user
            ? (question, options) => params.hooks.ask_user!(question, options)
            : undefined,
        });
        const stat = write_stat(call.name, parsed.args, before);
        const extra: Partial<AgentTraceEntry> = { ...(stat || {}) };
        if (call.name === 'run_command') extra.output = String(result);
        safe_trace('result', call.name, short_result(result), tid, extra);
      }
      used.push(call.name);
      if (!parsed.error) {
        const note = note_from_result(call.name, parsed.args, result);
        if (note) observe(observed, note);
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: String(result) });
    }
    if (params.hooks.is_stopped()) break;
  }

  if (!answer && !params.hooks.is_stopped()) {
    safe_phase({ phase: 'thinking', label: 'writing the answer' });
const closing: ChatMessage[] = [
      ...messages,
      {
        role: 'user',
        content:
          'This turn has reached its tool budget. Write the answer now, in this order: ' +
          '(1) exactly what you changed and which commands ran, (2) what is still missing, ' +
          '(3) the next concrete command or edit the user can run to finish. ' +
          'Do not apologise, do not say the task is impossible, and never tell the user to ' +
          'fix things manually — give them the exact next step instead.',
      },
    ];
    const raw_final: string[] = [];
    try {
      const source_final = client.stream(params.model, system, closing, max_tokens, temperature, false, top_p, null, signal, effort.level);
      for await (const piece of source_final) {
        if (params.hooks.is_stopped()) break;
        const chunk = String(piece);
        raw_final.push(chunk);
        if (chunk) params.hooks.delta?.(chunk);
      }
    } catch (error) {
      take_usage();
      if (!params.hooks.is_stopped() && !isAbortLike(error)) throw error;
    }
    take_usage();
    answer = raw_final.join('');
  }

  const visible = hold.sanitize_visible_reply(answer, '', system) || String(answer ?? '').trim();
  return { text: visible, client, steps, used_tools: used, usage, observed };
}

export function agent_host_line(config: ForgeConfig): string {
  const shell = config['agent_shell'] ? 'shell on' : 'shell off';
  const web = config['agent_web'] ? 'web on' : 'web off';
  return `${process.platform} · ${os.arch()} · ${shell} · ${web}`;
}
