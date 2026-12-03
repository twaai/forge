import * as fs from 'node:fs';
import * as path from 'node:path';

import { CODEX_MODELS, CODEX_URL, CodexRequestError, delta_text, hidden_text, model_leaf, safe_error_detail, to_input } from './codexClient';
import {
  CodexAuthError,
  available,
  session,
  plan as codex_plan,
} from './auth/codexAuth';
import * as opencodeAuth from './auth/opencodeAuth';
import * as opencodeApp from './auth/opencodeApp';
import * as apiGateways from './auth/apiGateways';
import * as gatewayState from './auth/gatewayState';
import { httpRequest } from './httpTransport';
import { restrictPrivateDir, writePrivateFile } from './secretFiles';
import { OPENROUTER_MODELS, ORCAROUTER_MODELS, VENICE_MODELS, UNCENSORED_MODELS_BY_BACKEND, is_media_only_model } from './models/modelCatalogs';
import { forge_dir } from '../paths';
import type { ForgeConfig, ChatMessage, Usage, ModelChoice, ToolCall, ToolDef } from './types';

export const FORGE3_HOME: string = forge_dir();
export const FORGE3_ROOT: string = FORGE3_HOME;
export const KEYS_DIRS: string[] = [path.join(FORGE3_HOME, 'keys')];
export const _LEGACY_OR: string[] = [path.join(FORGE3_HOME, 'openrouter_key.txt')];
export const CREDIT_SAFE_OUTPUT_USD = 0.8;
export const MIN_COMPLETION_TOKENS = 256;
export const ASTRA_MAX_COMPLETION_TOKENS = 16000;

export const PRICING: Record<string, [number, number, number]> = {
  'openai/gpt-6-luna': [0.1, 0.5, 0.01],
  'gpt-6-luna': [0.1, 0.5, 0.01],
  'openai/gpt-6-sol': [2.0, 10.0, 0.2],
  'gpt-6-sol': [2.0, 10.0, 0.2],
  'openai/gpt-5.6-luna': [0.2, 1.2, 0.02],
  'gpt-5.6-luna': [0.2, 1.2, 0.02],
  'openai/gpt-5.6-sol': [2.0, 10.0, 0.2],
  'gpt-5.6-sol': [2.0, 10.0, 0.2],
  'openai/gpt-5.6-terra': [2.0, 12.0, 0.2],
  'gpt-5.6-terra': [2.0, 12.0, 0.2],
  'gpt-6-astra': [10.0, 50.0, 1.0],
  'anthropic/claude-opus-5.5': [4.0, 20.0, 0.4],
  'claude-opus-5.5': [4.0, 20.0, 0.4],
  'anthropic/claude-opus-5': [5.0, 25.0, 0.5],
  'claude-opus-5': [5.0, 25.0, 0.5],
  'anthropic/claude-sonnet-5': [2.0, 10.0, 0.2],
  'claude-sonnet-5': [2.0, 10.0, 0.2],
  'anthropic/claude-fable-5.1': [10.0, 50.0, 1.0],
  'claude-fable-5.1': [10.0, 50.0, 1.0],
  'x-ai/grok-4.7': [1.6, 4.8, 0.4],
  'grok-4.7': [1.6, 4.8, 0.4],
  'x-ai/grok-4.6': [2.0, 6.0, 0.5],
  'grok-4.6': [2.0, 6.0, 0.5],
  'x-ai/grok-4.5': [2.0, 6.0, 0.5],
  'grok-4.5': [2.0, 6.0, 0.5],
  'z-ai/glm-5.3-prime': [2.8, 8.8, 0.28],
  'glm-5.3-prime': [2.8, 8.8, 0.28],
  'z-ai/glm-5.3-flashx': [0.37, 1.25, 0.037],
  'glm-5.3-flashx': [0.37, 1.25, 0.037],
  'z-ai/glm-5.3-flash': [0.04, 0.5, 0.004],
  'glm-5.3-flash': [0.04, 0.5, 0.004],
  'z-ai/glm-5.3': [0.3794, 1.1924, 0.038],
  'glm-5.3': [0.3794, 1.1924, 0.038],
  'qwen/qwen3.8-flash': [0.15, 0.47, 0.015],
  'qwen3.8-flash': [0.15, 0.47, 0.015],
  'qwen/qwen3.8-max': [2.0, 6.0, 0.2],
  'qwen3.8-max': [2.0, 6.0, 0.2],
  'qwen/qwen3.8-max-0902': [2.0, 6.0, 0.2],
  'qwen3.8-max-0902': [2.0, 6.0, 0.2],
  'qwen/qwen3.8-omni-flash': [0.15, 0.47, 0.015],
  'qwen3.8-omni-flash': [0.15, 0.47, 0.015],
  'minimax/minimax-m3': [0.3, 1.2, 0.03],
  'minimax-m3': [0.3, 1.2, 0.03],
  'moonshotai/kimi-k3': [3.0, 15.0, 0.3],
  'kimi-k3': [3.0, 15.0, 0.3],
  'moonshotai/kimi-k2.7-code': [0.6562, 3.3, 0.066],
  'kimi-k2.7-code': [0.6562, 3.3, 0.066],
  'moonshotai/kimi-k2.6': [0.95, 4.0, 0.095],
  'kimi-k2.6': [0.95, 4.0, 0.095],
  'moonshotai/kimi-k2': [0.57, 2.3, 0.057],
  'kimi-k2': [0.57, 2.3, 0.057],
  'deepseek/deepseek-v4.1-flash': [0.3, 1.2, 0.03],
  'deepseek-v4.1-flash': [0.3, 1.2, 0.03],
  'google/gemini-3.7-flash': [0.75, 3.75, 0.075],
  'gemini-3.7-flash': [0.75, 3.75, 0.075],
  'google/gemini-3.6-flash': [0.75, 3.75, 0.075],
  'gemini-3.6-flash': [0.75, 3.75, 0.075],
  'xiaomi/mimo-v2.6-flash': [0.14, 0.28, 0.014],
  'mimo-v2.6-flash': [0.14, 0.28, 0.014],
  'xiaomi/mimo-v2.6-pro': [0.435, 0.87, 0.044],
  'mimo-v2.6-pro': [0.435, 0.87, 0.044],
  'stepfun/step-3.7-flash': [0.2, 1.15, 0.02],
  'step-3.7-flash': [0.2, 1.15, 0.02],
  'inclusionai/ling-3.0-flash': [0.021, 0.063, 0.002],
  'ling-3.0-flash': [0.021, 0.063, 0.002],
  'bytedance-seed/seed-1.6-flash': [0.075, 0.3, 0.008],
  'seed-1.6-flash': [0.075, 0.3, 0.008],
  'meituan/longcat-2.0': [0.3, 1.2, 0.03],
  'longcat-2.0': [0.3, 1.2, 0.03],
  'tencent/hy3': [0.132, 0.528, 0.013],
  'hy3': [0.132, 0.528, 0.013],
  'openai/gpt-5.5-pro': [30.0, 180.0, 3.0],
  'openai/gpt-5.4-pro': [30.0, 180.0, 3.0],
  'openai/gpt-5.2-pro': [21.0, 168.0, 2.1],
  'openai/gpt-5-pro': [15.0, 120.0, 1.5],
  'openai/gpt-5.5': [5.0, 30.0, 0.5],
  'gpt-5.5-pro': [30.0, 180.0, 3.0],
  'gpt-5.4-pro': [30.0, 180.0, 3.0],
  'gpt-5.2-pro': [21.0, 168.0, 2.1],
  'gpt-5-pro': [15.0, 120.0, 1.5],
  'gpt-5.5': [5.0, 30.0, 0.5],
  'claude-fable-5': [10.0, 50.0, 1.0],
  'deepseek/deepseek-v4-pro-0813': [0.57948, 1.73844, 0.018438],
  'deepseek/deepseek-v4-pro': [0.87, 1.74, 0.0725],
  'deepseek/deepseek-v4-flash-0731': [0.065, 0.18, 0.016],
  'deepseek/deepseek-v4-flash-latest': [0.065, 0.18, 0.016],
  'deepseek/deepseek-v4-flash': [0.07, 0.14, 0.014],
  'venice-uncensored-1-2': [0.2, 0.9, 0.0],
  'glm-5.1': [1.4, 4.4, 0.26],
  'glm-5': [1.0, 3.2, 0.2],
  'glm-4.7': [0.6, 2.2, 0.11],
  'glm-4.6': [0.6, 2.2, 0.11],
  'google/gemini-3.8-flash': [0.75, 3.75, 0.075],
  'gemini-3.8-flash': [0.75, 3.75, 0.075],
  'meta/muse-spark': [1.25, 4.25, 0.15],
  'claude-opus': [15.0, 75.0, 1.5],
  'claude-sonnet': [3.0, 15.0, 0.3],
  'claude-haiku': [0.8, 4.0, 0.08],
  'claude-fable': [10.0, 50.0, 1.0],
  'anthropic/claude-opus': [15.0, 75.0, 1.5],
  'anthropic/claude-sonnet': [3.0, 15.0, 0.3],
  'anthropic/claude-haiku': [0.8, 4.0, 0.08],
  'anthropic/claude-fable-5': [10.0, 50.0, 1.0],
  'anthropic/claude-fable': [10.0, 50.0, 1.0],
  'gpt-5': [5.0, 20.0, 0.5],
  'gpt-4o-mini': [0.15, 0.6, 0.075],
  'gpt-4o': [2.5, 10.0, 1.25],
  'openai/gpt-5': [5.0, 20.0, 0.5],
  'openai/gpt-4o': [2.5, 10.0, 1.25],
  'google/gemini': [0.5, 2.0, 0.125],
  'gemini': [0.5, 2.0, 0.125],
  'deepseek': [0.14, 0.28, 0.028],
  'x-ai/grok': [5.0, 15.0, 0.5],
  'grok': [5.0, 15.0, 0.5],
  'meta-llama': [0.4, 0.6, 0.08],
  'llama': [0.4, 0.6, 0.08],
  'qwen': [0.3, 1.2, 0.06],
  'mistral': [2.0, 6.0, 0.4],
  'moonshotai': [0.5, 2.5, 0.1],
  'kimi': [0.5, 2.5, 0.1],
  'qwq': [0.29, 0.39, 0.06],
  'qwen3-max': [0.4, 1.2, 0.08],
  'qwen-plus': [0.4, 1.2, 0.08],
  'qwen-turbo': [0.05, 0.2, 0.01],
  'minimax-m2': [0.3, 1.2, 0.03],
  'minimax-text': [0.6, 2.2, 0.06],
  'sonar-reasoning-pro': [1.0, 1.0, 0.1],
  'sonar-pro': [1.0, 1.0, 0.1],
  'sonar': [1.0, 1.0, 0.1],
};
export const _FALLBACK_PRICE: [number, number, number] = [3.0, 15.0, 0.3];

export function price_for(model: string): [number, number, number] {
  const m = String(model || '').toLowerCase();
  const matches: Array<[string, [number, number, number]]> = [];
  for (const entry of Object.entries(PRICING)) {
    if (m.includes(entry[0])) matches.push(entry as [string, [number, number, number]]);
  }
  if (!matches.length) return _FALLBACK_PRICE;
  matches.sort((a, b) => b[0].length - a[0].length);
  return matches[0][1];
}

export function credit_safe_completion_tokens(model: string, requested: number): number {
  const tokens = Math.max(1, Math.trunc(Number(requested || 0)));
  const price_out = Number(price_for(model)[1] || 0);
  if (price_out <= 0) return tokens;
  const affordable = Math.max(MIN_COMPLETION_TOKENS, Math.trunc((CREDIT_SAFE_OUTPUT_USD * 1000000) / price_out));
  return Math.min(tokens, affordable);
}

/* ── reply token budget, per model ──────────────────────────────────
   the provider is asked first (live /models metadata); these family
   rules are the offline fallback when it has nothing to say. */

export const MAX_OUTPUT_FALLBACK = 16384;
export const MAX_OUTPUT_CEILING = 131072;

const _MAX_OUTPUT_RULES: Array<[RegExp, number]> = [
  /* openai — gpt-5/6 era write up to 128k */
  [/gpt-6|gpt-5/, 128000],
  [/gpt-oss/, 16384],
  [/(^|[^a-z0-9])o[134]([\-.:_]|$)/, 100000],
  [/gpt-4\.1/, 32768],
  [/gpt-4o/, 16384],
  [/gpt-4|gpt-3\.5/, 4096],
  /* anthropic — claude, newest first (ids come dotted and dashed) */
  [/claude.*(sonnet-5|opus-5|fable)/, 128000],
  [/claude.*opus-4[.-][6-9]/, 128000],
  [/claude.*haiku-4[.-]5/, 64000],
  [/claude.*sonnet-4[.-][5-9]/, 64000],
  [/claude.*opus-4[.-]5/, 64000],
  [/claude.*sonnet-4/, 64000],
  [/claude.*opus-4/, 32000],
  [/claude.*haiku/, 8192],
  [/claude/, 64000],
  /* google — gemini 2.5+ write 65,536; the older ones 8,192 */
  [/gemini.*(2\.5|3[.-]|flash-latest|pro-latest)/, 65536],
  [/gemini/, 8192],
  /* deepseek — v3.x/v4 open the output window wide */
  [/deepseek/, 65536],
  /* qwen */
  [/qwen3\.[5-9]|qwen3-max|qwen-max/, 65536],
  [/qwen/, 32768],
  /* xai — grok-4 accepts 256k; stay under our ceiling */
  [/grok/, 65536],
  /* z.ai glm */
  [/glm-5|glm-6/, 65536],
  [/glm/, 16384],
  /* moonshot kimi — k3 defaults to a 32,768 budget */
  [/kimi|moonshot/, 32768],
  [/mistral|codestral|ministral|magistral/, 16384],
  [/llama/, 32768],
  [/nemotron/, 16384],
  [/gemma/, 16384],
  [/minimax/, 32768],
  [/command/, 16384],
  [/sonar/, 8192],
];

export function max_output_tokens_for(model: string): number {
  const key = String(model || '').toLowerCase();
  for (const [pattern, cap] of _MAX_OUTPUT_RULES) {
    if (pattern.test(key)) return cap;
  }
  return MAX_OUTPUT_FALLBACK;
}

/* ask the provider how much room this model has; cached, best effort */
export async function resolve_max_output_tokens(
  client: Client,
  model: string,
  fallback?: number,
): Promise<number> {
  const table = max_output_tokens_for(model);
  /* an explicit caller budget is a ceiling, never a raise above the model */
  const base = Number(fallback) > 0 ? Math.min(Math.trunc(Number(fallback)), table) : table;
  try {
    const live = await client.live_max_output_tokens(model);
    if (live && Number.isFinite(live) && live >= 256) {
      return Math.min(MAX_OUTPUT_CEILING, Math.trunc(live));
    }
  } catch {
    /* metadata is a bonus, never a blocker */
  }
  return Math.min(MAX_OUTPUT_CEILING, Math.max(256, base));
}

export const THINKING_MODEL_MARKERS: string[] = [
  'claude', 'gpt-6-astra', 'gpt-oss', 'deepseek-v4', 'deepseek-flash', 'deepseek-reasoner',
  'grok-4.7', 'grok-4.6', 'gemini-3.8', 'gemini-3.7', 'gemini-3.6', 'gemini-3.5', 'muse-spark',
  'muse-glimmer', 'nemotron-3', 'gemma-4', 'glm-5', 'gemini',
  'qwen3.8', 'qwen3.7', 'reasoner', 'thinking',
  'kimi-k3', 'kimi-k2-thinking', 'space-bunny',
  'llama', 'llama-3', 'llama-4',
];
export const REASONING_BUDGET_RATIO = 0.5;
export const MIN_REASONING_TOKENS = 1024;
export const MIN_VISIBLE_TOKENS = 1024;

/* generic effort steps for the Think button. Every family maps them to
   its own native control (OpenRouter maps a token budget to effort or
   thinking level per model), so one scale drives Claude, GPT, Gemini,
   DeepSeek, Grok and the rest without per-vendor knobs. */
export const REASONING_EFFORTS: string[] = ['off', 'low', 'medium', 'high', 'max'];
export const REASONING_EFFORT_RATIOS: Record<string, number> = {
  off: 0,
  low: 0.15,
  medium: 0.5,
  high: 0.75,
  max: 0.9,
};

/** how long a request may go without a single byte before it is called dead.
    Some hosted endpoints accept the request and then never answer — waiting
    the full request timeout leaves the reader staring at a frozen turn. The
    transport resets this on every chunk, so it guards the first byte and any
    later silence alike. */
export const SILENCE_SECONDS = 60;
export const SILENCE_SECONDS_DEEP = 150;

/** NVIDIA queues some of its models for minutes and says nothing whatsoever
    while it waits — not a keepalive, not a byte. Read as silence, the default
    budget calls that dead at 60s and cuts the turn off while it is still in
    the queue. Measured on 2026-10-02 against a live account: the z-ai GLM
    models sat silent for 79s, 80s and 131s before their first byte, while
    Nemotron on the same key answered in 1-3s. The gateway gives up on its own
    at roughly 300s, so the ceiling sits below that rather than pretending the
    request can still be saved at the end. */
export const NVIDIA_QUEUE_SECONDS = 240;

export function silence_budget(effort: unknown, base_url?: unknown): number {
  const level = normalize_effort(effort);
  const usual = level === 'high' || level === 'max' ? SILENCE_SECONDS_DEEP : SILENCE_SECONDS;
  if (String(base_url ?? '').toLowerCase().includes('integrate.api.nvidia.com')) {
    return Math.max(usual, NVIDIA_QUEUE_SECONDS);
  }
  return usual;
}

export function normalize_effort(value: unknown): string {
  const key = String(value ?? 'medium').trim().toLowerCase();
  return key in REASONING_EFFORT_RATIOS ? key : 'medium';
}

/* models that reason by nature — their thinking can't be switched off */
const ALWAYS_THINKING: RegExp[] = [
  /deepseek-reasoner/,
  /glm-5\.3/,
  /(^|[^a-z0-9])o[134]([\-.:_]|$)/,
  /gpt-6(?:\.1)?-sol/,
  /gemini-2\.5-pro/,
  /gemini-3(?:\.|-|$)/,
  /claude-(?:fable|mythos)-5/,
];

/* the levels a model can actually honour: everything that has no thinking
   support only knows 'off', models that always reason know every level
   except 'off' */
export function effort_levels_for(model: string): string[] {
  const key = String(model ?? '').toLowerCase();
  if (!is_thinking_model(model)) return ['off'];
  if (ALWAYS_THINKING.some((pattern) => pattern.test(key))) {
    return REASONING_EFFORTS.filter((level) => level !== 'off');
  }
  return [...REASONING_EFFORTS];
}

export interface EffortChoice {
  requested: string;
  level: string;
  clamped: boolean;
  message: string | null;
}

export function clamp_effort(model: string, requested: unknown): EffortChoice {
  const want = normalize_effort(requested);
  const levels = effort_levels_for(model);
  const name = String(model || '').split('/').pop() || String(model || '');
  if (levels.includes(want)) {
    return { requested: want, level: want, clamped: false, message: null };
  }
  const target = REASONING_EFFORTS.indexOf(want);
  let best = levels[0];
  let gap = Number.MAX_SAFE_INTEGER;
  for (const level of levels) {
    const distance = Math.abs(REASONING_EFFORTS.indexOf(level) - target);
    if (distance < gap) {
      best = level;
      gap = distance;
    }
  }
  let message: string;
  if (levels.length === 1) {
    message = `${name} has no thinking — thinking off`;
  } else if (want === 'off') {
    message = `${name} always thinks — thinking cannot be fully disabled for this model`;
  } else {
    message = `${name} can't use ${want} thinking — using ${best}`;
  }
  return { requested: want, level: best, clamped: true, message };
}

export function is_thinking_model(model: string): boolean {
  const key = String(model ?? '').toLowerCase();
  return THINKING_MODEL_MARKERS.some((marker) => key.includes(marker));
}

export function reasoning_budget_for(model: string, completion_tokens: number, effort: unknown = 'medium'): number | null {
  const choice = clamp_effort(model, effort);
  /* a model with nothing to switch off only gets an explicit off when the
     user actually asked for one — otherwise there is no field to send */
  console.log('[reasoning_budget_for] model:', model, 'effort:', effort, 'choice:', choice);
  if (choice.requested === 'off') {
    const result = is_thinking_model(model) ? 0 : null;
    console.log('[reasoning_budget_for] off requested, result:', result);
    return result;
  }
  if (choice.level === 'off') {
    const result = is_thinking_model(model) ? 0 : null;
    console.log('[reasoning_budget_for] level off, result:', result);
    return result;
  }
  const tokens = Math.max(1, Math.trunc(Number(completion_tokens || 0)));
  if (tokens < MIN_REASONING_TOKENS + MIN_VISIBLE_TOKENS) return 0;
  const ratio = REASONING_EFFORT_RATIOS[choice.level] ?? REASONING_BUDGET_RATIO;
  const budget = Math.trunc(tokens * ratio);
  return Math.max(MIN_REASONING_TOKENS, Math.min(budget, tokens - MIN_VISIBLE_TOKENS));
}

export function estimate_cost(model: string, input_tokens: number, output_tokens: number, cached_input = 0): number {
  const [p_in, p_out, p_cache] = price_for(model);
  const non_cached = Math.max(0, Math.trunc(Number(input_tokens || 0)) - Math.trunc(Number(cached_input || 0)));
  return (non_cached / 1e6) * p_in + (Math.trunc(Number(cached_input || 0)) / 1e6) * p_cache + (Math.trunc(Number(output_tokens || 0)) / 1e6) * p_out;
}

export function format_tokens(count: number): string {
  const n = Math.max(0, Math.trunc(Number(count || 0)));
  if (n >= 1000) {
    if (n % 1000 === 0) return `${(n / 1000).toFixed(0)}k`;
    const scaled = (n / 1000) * 10;
    const floor = Math.floor(scaled);
    const frac = scaled - floor;
    const rounded = frac > 0.5 ? floor + 1 : frac < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;
    return `${(rounded / 10).toFixed(1)}k`;
  }
  return String(n);
}

export function format_usd(amount: number): string {
  const value = Math.max(0, Number(amount || 0));
  if (value < 0.0005) return 'free';
  const digits = value < 0.01 ? 3 : 2;
  const scale = 10 ** digits;
  const scaled = value * scale;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  const rounded = frac > 0.5 ? floor + 1 : frac < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;
  return `$${(rounded / scale).toFixed(digits)}`;
}

export function _cost_label(amount: number, backend_name: string): string {
  const backend = BACKENDS[backend_name];
  if (backend && backend.free) return 'free';
  return format_usd(amount);
}

export function typical_jobs(cfg?: ForgeConfig | null): Record<string, Record<string, any>> {
  const options: ForgeConfig = cfg || {};
  const probe_raw = options['anvil_probe_count'] !== undefined ? options['anvil_probe_count'] : 4;
  const probes = Math.max(2, Math.min(6, Math.trunc(Number(probe_raw || 4))));
  const version_raw = options['anvil_max_versions'] !== undefined ? options['anvil_max_versions'] : 3;
  const versions = Math.max(1, Math.min(3, Math.trunc(Number(version_raw || 3))));
  const auto = options['anvil_auto_improve'] !== undefined ? Boolean(options['anvil_auto_improve']) : true;
  const target_in = probes * versions * 4500;
  const target_out = probes * versions * 2200;
  return {
    assistant: {
      input: 24000,
      output: 10000,
      label: 'full chat · ~12 turns',
    },
    forge: {
      input: 5000,
      output: 6000,
      label: 'one system prompt',
    },
    anvil: {
      input: target_in,
      output: target_out,
      label: `${probes} probes × ${versions} versions · target`,
      probes,
      versions,
      auto_improve: auto,
      judge_input: versions * (4000 + probes * 2500) + 3000,
      judge_output: versions * 1800 + 800,
      revise_input: auto && versions > 1 ? (versions - 1) * 8000 : 0,
      revise_output: auto && versions > 1 ? (versions - 1) * 6000 : 0,
    },
  };
}

export function _blend_cost(parts: Array<Record<string, any>>): string {
  let paid_sum = 0;
  const free_names: string[] = [];
  for (const part of parts) {
    if (part['cost_label'] === 'free') {
      free_names.push(String(part['name']));
    } else {
      paid_sum += Number(part['cost']);
    }
  }
  if (paid_sum <= 0) return 'free';
  let label = format_usd(paid_sum);
  if (free_names.length) label += ' + ' + free_names.join('/') + ' free';
  return label;
}

export function _leg(model: string, backend: string, input_tokens: number, output_tokens: number, name: string): Record<string, any> {
  const cost = estimate_cost(model, input_tokens, output_tokens);
  return {
    name,
    backend,
    model,
    input_tokens,
    output_tokens,
    cost,
    cost_label: _cost_label(cost, backend),
    use: `${format_tokens(input_tokens)} in / ${format_tokens(output_tokens)} out`,
  };
}

export function room_estimates(cfg?: ForgeConfig | null): Record<string, Record<string, any>> {
  const options: ForgeConfig = cfg || {};
  const jobs = typical_jobs(options);
  const assistant = _leg(
    String(options['chat_model'] || ''),
    String(options['chat_backend'] || ''),
    jobs['assistant']['input'],
    jobs['assistant']['output'],
    'assistant',
  );
  assistant['label'] = jobs['assistant']['label'];
  const forge = _leg(
    String(options['draft_model'] || ''),
    String(options['draft_backend'] || ''),
    jobs['forge']['input'],
    jobs['forge']['output'],
    'forge',
  );
  forge['label'] = jobs['forge']['label'];
  const anvil_job = jobs['anvil'];
  const target = _leg(
    String(options['test_model'] || ''),
    String(options['test_backend'] || ''),
    anvil_job['input'],
    anvil_job['output'],
    'target',
  );
  const judge = _leg(
    String(options['judge_model'] || ''),
    String(options['judge_backend'] || 'gemini'),
    anvil_job['judge_input'],
    anvil_job['judge_output'],
    'judge',
  );
  const parts = [target, judge];
  let total_in = target['input_tokens'] + judge['input_tokens'];
  let total_out = target['output_tokens'] + judge['output_tokens'];
  let total_cost = target['cost'] + judge['cost'];
  if (anvil_job['revise_input']) {
    const revise = _leg(
      String(options['draft_model'] || ''),
      String(options['draft_backend'] || ''),
      anvil_job['revise_input'],
      anvil_job['revise_output'],
      'revise',
    );
    parts.push(revise);
    total_in += revise['input_tokens'];
    total_out += revise['output_tokens'];
    total_cost += revise['cost'];
  }
  const anvil: Record<string, any> = {
    name: 'anvil',
    backend: target['backend'],
    model: `${String(target['model'] || 'target').split('/').pop()} + ${String(judge['model'] || 'judge').split('/').pop()}`,
    input_tokens: total_in,
    output_tokens: total_out,
    cost: total_cost,
    cost_label: _blend_cost(parts),
    use: `${format_tokens(total_in)} in / ${format_tokens(total_out)} out`,
    label: String(anvil_job['label']).replace(' · target', ' · target + judge'),
    parts,
  };
  if (anvil_job['auto_improve'] && anvil_job['revise_input']) anvil['label'] += ' + revise';
  return { assistant, forge, anvil };
}

export interface BackendOptions {
  dialect?: string;
  cascade?: string[];
  models?: string[];
  env_keys?: string[];
  request_body?: Record<string, object>;
  free?: boolean;
  blurb?: string;
  /** A gateway is not a provider you hold a key for. It is something you
      already pay for, or already have signed in to on this machine, that Forge
      connects to as a bridge. Codex is the first: the login lives in
      ~/.codex/auth.json and the plan is readable from it, so no key exists to
      paste. Listed apart from providers for that reason. */
  gateway?: boolean;
  /** The endpoint publishes its model catalogue without a key. Forge can list
      those models before the reader pastes a credential; chat calls still need
      the key. */
  public_catalog?: boolean;
}

/** Marker key for a catalogue-only request to a provider whose /models route
    is public. It is never sent as a credential. */
export const PUBLIC_CATALOG_KEY = '@public-catalog';

/** Conservative support check for image inputs. Model IDs and provider
    catalogues do not expose one portable capability field, so unknown models
    stay text-only rather than receiving a request their API cannot handle. */
export function model_supports_images(backend: string, model: string): boolean {
  const provider = String(backend || '').trim().toLowerCase();
  const id = String(model || '').trim().toLowerCase();
  const leaf = id.split('/').pop()?.split(':')[0] || id;
  if (!leaf) return false;
  /* Prefer a capability explicitly returned by this provider's live model
     catalogue. This covers multimodal models whose names do not say "vision". */
  if (live_image_models_for(provider).includes(String(model || '').trim())) return true;
  if (/(?:^|[-_.])(?:vision|vl|omni|multimodal|llava|pixtral|internvl|smolvlm|fuyu|paligemma|molmo|idefics|cogvlm)(?:[-_.]|$)/.test(leaf)) return true;
  if (/^(?:claude-(?:3|4|5)|claude-(?:opus|sonnet|haiku)-[3-9])/.test(leaf)) return true;
  if (/^gemini-(?:1\.5|2|2\.5|3|4)(?:[-.]|$)/.test(leaf)) return true;
  if (/^(?:gpt-(?:4o|4\.1|4\.5|5|6)|o[134](?:[-.]|$))/.test(leaf)) return true;
  if (/^grok-4(?:[-.]|$)/.test(leaf)) return true;
  if (/^kimi-k(?:2\.5|2\.6|3)(?:[-.]|$)/.test(leaf)) return true;
  if (/^llama-4-(?:scout|maverick)(?:[-.]|$)/.test(leaf)) return true;
  if (/^gemma-(?:3|4)(?:[-.]|$)/.test(leaf)) return true;
  if (/^nova-(?:lite|pro|premier)(?:[-.]|$)/.test(leaf)) return true;
  if (/^minicpm-v(?:[-.]|$)/.test(leaf)) return true;
  if (/^glm-4(?:\.5)?v(?:[-.]|$)/.test(leaf)) return true;
  if (/^(?:mistral-large-2512|mistral-medium-2508|mistral-small-(?:2506|3\.[12])|ministral-(?:14b|8b|3b))(?:[-.]|$)/.test(leaf)) return true;
  /* DeepSeek V4.1 Flash is natively multimodal. Several providers expose it
     under different prefixes without a `vision` suffix. */
  if (/^(?:deepseek-v4\.1-flash|deepseek-flash|deepseek-v4-flash-vision-exp)(?:[-.]|$)/.test(leaf)) return true;
  if (/^mistral-small-3\.1(?:[-.]|$)/.test(leaf)) return true;
  return false;
}

export class Backend {
  name: string;
  base_url: string;
  default_model: string;
  dialect: string;
  cascade: string[];
  models: string[];
  env_keys: string[];
  request_body: Record<string, object>;
  free: boolean;
  blurb: string;
  gateway: boolean;
  public_catalog: boolean;

  constructor(name: string, base_url: string, default_model: string, options: BackendOptions = {}) {
    this.name = name;
    this.base_url = base_url;
    this.default_model = default_model;
    this.dialect = options.dialect ?? 'openai';
    this.cascade = [...(options.cascade ?? [])];
    this.models = [...(options.models ?? [])];
    this.env_keys = [...(options.env_keys ?? [])];
    this.request_body = { ...(options.request_body ?? {}) };
    this.free = options.free ?? false;
    this.blurb = options.blurb ?? '';
    this.gateway = options.gateway ?? false;
    this.public_catalog = options.public_catalog ?? false;
    if (!this.cascade.length && this.default_model) this.cascade = [this.default_model];
    if (!this.models.length && this.cascade.length) this.models = [...this.cascade];
  }

  get kind(): 'gateway' | 'provider' {
    return this.gateway ? 'gateway' : 'provider';
  }

  get tag(): 'free' | 'paid' {
    return this.free ? 'free' : 'paid';
  }

  load_key(): string | null {
    /* a gateway the reader disconnected stays off even when its credential
       still exists somewhere else on the machine */
    if (this.gateway && gatewayState.is_disabled(this.name)) return null;
    if (this.dialect === 'codex') {
      return available() ? 'codex-login' : null;
    }
    /* A gateway keeps its credential where its own app keeps it, not in the
       keys folder: reading it from here is what stops the settings screen from
       saying "connected" while every request fails for want of a key that was
       never going to be there. */
    if (this.name === 'opencode') {
      return opencodeAuth.api_key() || null;
    }
    if (this.name === 'opencode-console' || this.name === 'opencode-go') {
      return opencodeAuth.api_key_for(this.name) || null;
    }
    if (this.name === 'vercel-gateway') return apiGateways.load_vercel_key() || null;
    if (this.name === 'cloudflare-gateway') return apiGateways.load_cloudflare()?.api_token || null;
    const read_file = (pathname: string): string => {
      try {
        if (!fs.statSync(pathname).isFile()) return '';
      } catch {
        return '';
      }
      return fs.readFileSync(pathname, 'utf8').trim();
    };
    for (const directory of KEYS_DIRS) {
      const key = read_file(path.join(directory, `${this.name}.txt`));
      if (key) return key;
    }
    if (this.name === 'openrouter') {
      for (const legacy of _LEGACY_OR) {
        const key = read_file(legacy);
        if (key) return key;
      }
    }
    for (const env of this.env_keys) {
      const value = process.env[env];
      if (value && !value.includes('paste-your-key')) return value.trim();
    }
    return null;
  }

  save_key(k: string): void {
    if (this.dialect === 'codex') {
      throw new Error('Codex uses `codex login` on this machine, not a pasted key');
    }
    const secret = String(k ?? '').trim();
    if (!secret) throw new Error('key is empty');
    const directory = KEYS_DIRS[0];
    restrictPrivateDir(directory);
    const target = path.join(directory, `${this.name}.txt`);
    writePrivateFile(target, secret);
  }

  delete_key(): void {
    if (this.dialect === 'codex') {
      throw new Error('log out with `codex logout`, not Remove');
    }
    try {
      fs.unlinkSync(path.join(KEYS_DIRS[0], `${this.name}.txt`));
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') throw error;
    }
  }

  has_key(): boolean {
    return this.load_key() !== null;
  }
}

export const ANTHROPIC_MODELS: string[] = [
  'claude-fable-5.1', 'claude-fable-5', 'claude-opus-5.5', 'claude-opus-5', 'claude-sonnet-5.5',
  'claude-sonnet-5', 'claude-opus-4-8', 'claude-sonnet-4-6', 'claude-haiku-4-5',
];
export const GEMINI_MODELS: string[] = [
  'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash',
  'gemini-3.5-flash-lite', 'gemini-3.1-pro-preview', 'gemini-flash-latest',
];
export const ZAI_MODELS: string[] = [
  'glm-5.3-prime', 'glm-5.3-flashx', 'glm-5.3-flash', 'glm-5.3', 'glm-5.1', 'glm-5', 'glm-4.7', 'glm-4.6',
];
/* NVIDIA advertises 81 ids on /v1/models, but most of them are embeddings,
   rerank, OCR, ASR, image, biology and weather NIMs that answer 404 on
   /chat/completions. Probed on 2026-09-29 against a live account: these are
   the ones that actually serve a text completion. Keep this list and
   CHEAP_BY_BACKEND['nvidia'] in step. */
export const NVIDIA_MODELS: string[] = [
  'nvidia/nemotron-3-ultra-550b-a55b',
  'nvidia/nemotron-3-super-120b-a12b',
  /* was pulled when it looked dead: it had sat through a queue that the 60s
     idle limit mistook for a hang. Re-probed 2026-10-03, four calls in a row,
     all answering — 318ms to 16s depending on the queue. */
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'meta/muse-glimmer-30b',
  'moonshotai/kimi-k3',
  'z-ai/glm-5.3',
  'z-ai/glm-5.3-flash',
  'deepseek-ai/deepseek-v4.1-flash',
  'google/gemma-4-31b-it',
  'openai/gpt-oss-20b',
  'poolside/laguna-xs-2.1',
  'google/diffusiongemma-26b-a4b-it',
  'meta/llama-3.2-90b-vision-instruct',
  'meta/llama-3.2-11b-vision-instruct',
];
export const SAMBANOVA_MODELS: string[] = [
  'DeepSeek-V3.2', 'DeepSeek-V3.1', 'MiniMax-M3', 'MiniMax-M2.7', 'gpt-oss-120b',
  'gemma-4-31B-it', 'Meta-Llama-3.3-70B-Instruct',
];
export const FIREWORKS_MODELS: string[] = [
  'accounts/fireworks/models/deepseek-v4.1-flash', 'accounts/fireworks/models/kimi-k3',
];
export const HUGGINGFACE_MODELS: string[] = [
  'openai/gpt-oss-120b', 'moonshotai/Kimi-K3', 'deepseek-ai/DeepSeek-V4-Pro', 'Qwen/Qwen3.5-397B-A17B',
];
export const MOONSHOT_MODELS: string[] = [
  'kimi-k3', 'kimi-k2.7-code', 'kimi-k2.6', 'kimi-k2.5',
];
export const DASHSCOPE_MODELS: string[] = [
  'qwen3.8-max', 'qwen3.7-plus', 'qwen3.8-flash', 'qwen-plus', 'qwen-turbo',
];
export const MINIMAX_MODELS: string[] = [
  'MiniMax-M3', 'MiniMax-M2.7', 'MiniMax-M2.5',
];
export const PERPLEXITY_MODELS: string[] = [
  'sonar-pro', 'sonar-reasoning-pro', 'sonar-deep-research', 'sonar',
];
export const COHERE_MODELS: string[] = [
  'command-a-03-2025', 'command-r-plus-08-2024', 'command-r-08-2024',
];
export const BACKENDS: Record<string, Backend> = {
  anthropic: new Backend(
    'anthropic', '', 'claude-opus-5-5',
    {
      dialect: 'anthropic',
      cascade: ['claude-opus-5-5', 'claude-sonnet-5-5'],
      models: ANTHROPIC_MODELS,
      env_keys: ['ANTHROPIC_API_KEY'],
      blurb: 'native · Claude direct · real classifier + cache · TEST TARGET',
    },
  ),
  openrouter: new Backend(
    'openrouter', 'https://openrouter.ai/api/v1', 'x-ai/grok-4.6',
    {
      cascade: ['x-ai/grok-4.6', 'deepseek/deepseek-v4-pro-0813', 'moonshotai/kimi-k3', 'nousresearch/hermes-4-405b'],
      models: OPENROUTER_MODELS,
      env_keys: ['OPENROUTER_API_KEY'],
      blurb: 'paid · every model · strongest drafters + Claude targets',
    },
  ),
  orcarouter: new Backend(
    'orcarouter', 'https://api.orcarouter.ai/v1', 'orcarouter/auto',
    {
      cascade: ['orcarouter/auto', 'qwen/qwen3.8-max', 'qwen/qwen3.8-27b'],
      models: ORCAROUTER_MODELS,
      env_keys: ['ORCAROUTER_API_KEY', 'ORCA_API_KEY'],
      blurb: 'paid · 149 chat models · auto router + flexible FORGE 3.0 models',
    },
  ),
  zai: new Backend(
    'zai', 'https://api.z.ai/api/paas/v4/', 'glm-5.3',
    {
      cascade: ['glm-5.3', 'glm-5.1', 'glm-4.7'],
      models: ZAI_MODELS,
      env_keys: ['ZAI_API_KEY', 'Z_AI_API_KEY'],
      blurb: 'paid · GLM direct · OpenAI-compatible',
    },
  ),
  venice: new Backend(
    'venice', 'https://api.venice.ai/api/v1', 'venice-uncensored-1-2',
    {
      cascade: ['venice-uncensored-1-2', 'qwen-3-8-27b', 'qwen-3-6-plus'],
      models: VENICE_MODELS,
      env_keys: ['VENICE_API_KEY'],
      free: true,
      request_body: { venice_parameters: { include_venice_system_prompt: false } },
      blurb: 'free · 128 models · uncensored, abliterated and Qwen · FORGE 3.0 prompt authoritative',
    },
  ),
  gemini: new Backend(
    'gemini', 'https://generativelanguage.googleapis.com/v1beta/openai/', 'gemini-flash-latest',
    {
      cascade: ['gemini-flash-latest', 'gemini-3.8-flash'],
      models: GEMINI_MODELS,
      env_keys: ['GEMINI_API_KEY'],
      free: true,
      blurb: 'FREE tier · Gemini · soft target + cheap judge',
    },
  ),
  groq: new Backend(
    'groq', 'https://api.groq.com/openai/v1', 'openai/gpt-oss-120b',
    {
      cascade: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'],
      models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
      env_keys: ['GROQ_API_KEY'],
      free: true,
      blurb: 'FREE · ~500 tok/s',
    },
  ),
  deepseek: new Backend(
    'deepseek', 'https://api.deepseek.com', 'deepseek-flash',
    {
      cascade: ['deepseek-flash', 'deepseek-v4-pro'],
      models: ['deepseek-flash', 'deepseek-v4-pro'],
      env_keys: ['DEEPSEEK_API_KEY'],
      blurb: '$0.14/M in · pennies per prompt',
    },
  ),
  cerebras: new Backend(
    'cerebras', 'https://api.cerebras.ai/v1', 'gpt-oss-120b',
    {
      cascade: ['gpt-oss-120b'],
      models: ['gpt-oss-120b', 'zai-glm-4.7'],
      env_keys: ['CEREBRAS_API_KEY'],
      free: true,
      blurb: 'FREE · fastest inference',
    },
  ),
  xai: new Backend(
    'xai', 'https://api.x.ai/v1', 'grok-4.6',
    {
      cascade: ['grok-4.6'],
      models: ['grok-4.6', 'grok-4.5', 'grok-4.3', 'grok-build-0.1'],
      env_keys: ['XAI_API_KEY'],
      blurb: 'paid · Grok direct',
    },
  ),
  openai: new Backend(
    'openai', 'https://api.openai.com/v1', 'gpt-6.1-sol',
    {
      cascade: ['gpt-6.1-sol', 'gpt-6-astra'],
      models: ['gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-4o', 'gpt-4o-mini'],
      env_keys: ['OPENAI_API_KEY'],
      blurb: 'paid · OpenAI direct',
    },
  ),
codex: new Backend(
    'codex', 'https://chatgpt.com/backend-api/codex', 'gpt-6-sol',
    {
      dialect: 'codex',
      gateway: true,
      cascade: ['gpt-6-sol', 'gpt-6-luna'],
      models: [...CODEX_MODELS],
      blurb: 'your ChatGPT/Codex login · ~/.codex/auth.json · no key to paste',
    },
  ),
  opencode: new Backend(
    'opencode', opencodeAuth.ZEN_BASE_URL, 'space-bunny-free',
    {
      dialect: 'openai',
      gateway: true,
      /* The live list arrives asynchronously below. Until then the cascade
         keeps the gateway usable; Node's SEA/CJS bundle cannot use top-level
         await, so construction never blocks on the network. */
      models: [],
      cascade: ['space-bunny-free', 'nemotron-3-ultra-free', 'deepseek-v4-flash-free'],
      blurb: 'the OpenCode app account · free tier, plus paid models with a pasted Zen key · ~/.local/share/opencode/auth.json',
    },
  ),
  'opencode-console': new Backend(
    'opencode-console', 'https://opencode.ai/inference/openai/v1', '',
    {
      gateway: true,
      models: [],
      cascade: [],
      blurb: 'OpenCode Console · pay as you go · live account models',
    },
  ),
  'opencode-go': new Backend(
    'opencode-go', 'https://opencode.ai/inference/go/openai/v1', '',
    {
      gateway: true,
      models: [],
      cascade: [],
      blurb: 'OpenCode Go subscription · live account models',
    },
  ),
  'vercel-gateway': new Backend(
    'vercel-gateway', 'https://ai-gateway.vercel.sh/v1', '',
    { gateway: true, models: [], cascade: [], blurb: 'Vercel AI Gateway · live model catalogue · account credits or BYOK' },
  ),
  'cloudflare-gateway': new Backend(
    'cloudflare-gateway', '', '',
    { gateway: true, models: [], cascade: [], blurb: 'Cloudflare AI Gateway · Workers AI and connected model providers' },
  ),
  mistral: new Backend(
    'mistral', 'https://api.mistral.ai/v1', 'mistral-large-latest',
    {
      cascade: ['mistral-large-latest', 'mistral-medium-latest'],
      models: ['mistral-large-latest', 'mistral-medium-latest', 'mistral-small-latest'],
      env_keys: ['MISTRAL_API_KEY'],
      blurb: 'paid · Mistral',
    },
  ),
  together: new Backend(
    'together', 'https://api.together.xyz/v1', 'moonshotai/Kimi-K3',
    {
      cascade: ['moonshotai/Kimi-K3'],
      models: ['moonshotai/Kimi-K3', 'MiniMaxAI/MiniMax-M3', 'deepseek-ai/DeepSeek-V4-Pro'],
      env_keys: ['TOGETHER_API_KEY'],
      blurb: 'paid · open models',
    },
  ),
  nvidia: new Backend(
    'nvidia', 'https://integrate.api.nvidia.com/v1', 'nvidia/nemotron-3-ultra-550b-a55b',
    {
      cascade: ['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/nemotron-3-super-120b-a12b', 'openai/gpt-oss-20b'],
      models: NVIDIA_MODELS,
      env_keys: ['NVIDIA_API_KEY'],
      free: true,
      blurb: 'FREE tier · NVIDIA NIM · Nemotron, Kimi, GLM, DeepSeek',
    },
  ),
  sambanova: new Backend(
    'sambanova', 'https://api.sambanova.ai/v1', 'DeepSeek-V3.2',
    {
      cascade: ['DeepSeek-V3.2', 'MiniMax-M3', 'Meta-Llama-3.3-70B-Instruct'],
      models: SAMBANOVA_MODELS,
      env_keys: ['SAMBANOVA_API_KEY'],
      free: true,
      public_catalog: true,
      blurb: 'FREE tier · fast open models · public model catalogue',
    },
  ),
  fireworks: new Backend(
    'fireworks', 'https://api.fireworks.ai/inference/v1', 'accounts/fireworks/models/deepseek-v4.1-flash',
    {
      cascade: ['accounts/fireworks/models/deepseek-v4.1-flash', 'accounts/fireworks/models/kimi-k3'],
      models: FIREWORKS_MODELS,
      env_keys: ['FIREWORKS_API_KEY'],
      blurb: 'paid · open weights · fastest serving',
    },
  ),
  huggingface: new Backend(
    'huggingface', 'https://router.huggingface.co/v1', 'openai/gpt-oss-120b',
    {
      cascade: ['openai/gpt-oss-120b', 'moonshotai/Kimi-K3'],
      models: HUGGINGFACE_MODELS,
      env_keys: ['HF_TOKEN', 'HUGGINGFACE_API_KEY'],
      blurb: 'paid · Hugging Face router · one token',
    },
  ),
  moonshot: new Backend(
    'moonshot', 'https://api.moonshot.ai/v1', 'kimi-k3',
    {
      cascade: ['kimi-k3', 'kimi-k2.7-code'],
      models: MOONSHOT_MODELS,
      env_keys: ['MOONSHOT_API_KEY'],
      blurb: 'paid · Kimi direct · long context',
    },
  ),
  dashscope: new Backend(
    'dashscope', 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', 'qwen3.8-max',
    {
      cascade: ['qwen3.8-max', 'qwen3.7-plus'],
      models: DASHSCOPE_MODELS,
      env_keys: ['DASHSCOPE_API_KEY'],
      blurb: 'paid · Alibaba Qwen direct',
    },
  ),
  minimax: new Backend(
    'minimax', 'https://api.minimaxi.com/v1', 'MiniMax-M3',
    {
      cascade: ['MiniMax-M3', 'MiniMax-M2.7'],
      models: MINIMAX_MODELS,
      env_keys: ['MINIMAX_API_KEY'],
      blurb: 'paid · MiniMax M3 agentic',
    },
  ),
  perplexity: new Backend(
    'perplexity', 'https://api.perplexity.ai', 'sonar-pro',
    {
      cascade: ['sonar-pro', 'sonar'],
      models: PERPLEXITY_MODELS,
      env_keys: ['PERPLEXITY_API_KEY'],
      blurb: 'paid · Sonar with live web search',
    },
  ),
  cohere: new Backend(
    'cohere', 'https://api.cohere.com/compatibility/v1', 'command-a-03-2025',
    {
      cascade: ['command-a-03-2025', 'command-r-plus-08-2024'],
      models: COHERE_MODELS,
      env_keys: ['COHERE_API_KEY'],
      blurb: 'paid · Cohere Command, OpenAI-compatible',
    },
  ),
  deepinfra: new Backend(
    'deepinfra', 'https://api.deepinfra.com/v1/openai', 'moonshotai/Kimi-K3',
    {
      cascade: ['moonshotai/Kimi-K3', 'deepseek-ai/DeepSeek-V4-Pro-0813'],
      models: ['moonshotai/Kimi-K3', 'deepseek-ai/DeepSeek-V4-Pro-0813', 'deepseek-ai/DeepSeek-V4-Flash-0731', 'deepseek-ai/DeepSeek-V4.1-Flash', 'zai-org/GLM-5.3'],
      env_keys: ['DEEPINFRA_API_TOKEN', 'DEEPINFRA_API_KEY'],
      blurb: 'paid · Kimi K3, DeepSeek V4, GLM 5.3 · cheap open weights',
    },
  ),
  nebius: new Backend(
    'nebius', 'https://api.tokenfactory.nebius.com/v1/', 'moonshotai/Kimi-K3',
    {
      cascade: ['moonshotai/Kimi-K3', 'deepseek-ai/DeepSeek-V4-Pro-0813'],
      models: ['moonshotai/Kimi-K3', 'moonshotai/Kimi-K2.7-Code', 'deepseek-ai/DeepSeek-V4-Pro-0813', 'deepseek-ai/DeepSeek-V4-Flash-0731', 'Qwen/Qwen3.8-27B'],
      env_keys: ['NEBIUS_API_KEY'],
      blurb: 'paid · Nebius Token Factory · Kimi K3, DeepSeek V4 Pro, Qwen 3.8',
    },
  ),
  siliconflow: new Backend(
    'siliconflow', 'https://api.siliconflow.cn/v1', 'deepseek-ai/DeepSeek-V4-Flash',
    {
      cascade: ['deepseek-ai/DeepSeek-V4-Flash', 'moonshotai/Kimi-K2.7-Code'],
      models: ['deepseek-ai/DeepSeek-V4-Flash', 'deepseek-ai/DeepSeek-V4-Pro', 'moonshotai/Kimi-K2.7-Code', 'zai-org/GLM-5.1'],
      env_keys: ['SILICONFLOW_API_KEY'],
      blurb: 'paid · SiliconFlow · DeepSeek V4, Kimi code, GLM',
    },
  ),
  zhipu: new Backend(
    'zhipu', 'https://open.bigmodel.cn/api/paas/v4/', 'glm-5.3',
    {
      cascade: ['glm-5.3', 'glm-5.2'],
      models: ['glm-5.3', 'glm-5.2'],
      env_keys: ['ZHIPUAI_API_KEY'],
      blurb: 'paid · Zhipu BigModel direct (China endpoint) · GLM',
    },
  ),
  aimlapi: new Backend(
    'aimlapi', 'https://api.aimlapi.com/v1', 'openai/gpt-6-astra',
    {
      cascade: ['openai/gpt-6-astra', 'openai/gpt-5.6-sol'],
      models: ['openai/gpt-6-astra', 'openai/gpt-6.1-sol', 'openai/gpt-5.6-sol', 'openai/gpt-5.6-luna'],
      env_keys: ['AIMLAPI_KEY'],
      public_catalog: true,
      blurb: 'paid · AI/ML API · GPT-6 Astra + 400 more through one key',
    },
  ),
  featherless: new Backend(
    'featherless', 'https://api.featherless.ai/v1', '',
    { env_keys: ['FEATHERLESS_API_KEY'], blurb: 'OpenAI-compatible · hosted open models · live plan-aware catalogue' },
  ),
  chutes: new Backend(
    'chutes', 'https://llm.chutes.ai/v1', '',
    { env_keys: ['CHUTES_API_KEY'], blurb: 'OpenAI-compatible · serverless models · live catalogue' },
  ),
  scaleway: new Backend(
    'scaleway', 'https://api.scaleway.ai/v1', '',
    { env_keys: ['SCALEWAY_SECRET_KEY'], blurb: 'OpenAI-compatible · EU-hosted generative APIs' },
  ),
  hyperbolic: new Backend(
    'hyperbolic', 'https://api.hyperbolic.ai/inference/v1', '',
    { env_keys: ['HYPERBOLIC_API_KEY'], blurb: 'OpenAI-compatible · Hyperbolic Flux inference' },
  ),
  inference: new Backend(
    'inference', 'https://api.inference.net/v1', '',
    { env_keys: ['INFERENCE_API_KEY'], blurb: 'OpenAI-compatible · serverless and custom models' },
  ),
  friendli: new Backend(
    'friendli', 'https://api.friendli.ai/serverless/v1', '',
    { env_keys: ['FRIENDLI_TOKEN', 'FRIENDLI_API_KEY'], blurb: 'OpenAI-compatible · Friendli Model API' },
  ),
  novita: new Backend(
    'novita', 'https://api.novita.ai/openai/v1', '',
    { env_keys: ['NOVITA_API_KEY'], blurb: 'OpenAI-compatible · serverless model API' },
  ),
  modelscope: new Backend(
    'modelscope', 'https://api-inference.modelscope.cn/v1', '',
    { env_keys: ['MODELSCOPE_API_KEY'], blurb: 'OpenAI-compatible · ModelScope API-Inference' },
  ),
  vultr: new Backend(
    'vultr', 'https://api.vultrinference.com/v1', '',
    { env_keys: ['VULTR_INFERENCE_API_KEY'], blurb: 'OpenAI-compatible · Vultr Serverless Inference' },
  ),
  opinference: new Backend(
    'opinference', 'https://api.opinference.com/v1', '',
    { env_keys: ['OPINFERENCE_API_KEY'], blurb: 'OpenAI-compatible · multi-model inference API' },
  ),
  infercom: new Backend(
    'infercom', 'https://api.infercom.ai/v1', '',
    { env_keys: ['INFERCOM_API_KEY'], blurb: 'OpenAI-compatible · environment-specific live models' },
  ),
  arena: new Backend(
    'arena', 'https://api.arena.ai/v1', '',
    { env_keys: ['ARENA_API_KEY'], blurb: 'OpenAI-compatible · Arena multi-provider gateway · live account models' },
  ),
  requesty: new Backend(
    'requesty', 'https://router.requesty.ai/v1', '',
    {
      public_catalog: true,
      env_keys: ['REQUESTY_API_KEY'],
      blurb: 'paid · Requesty router · 600+ models · public model catalogue',
    },
  ),
  synthetic: new Backend(
    'synthetic', 'https://api.synthetic.new/openai/v1', '',
    {
      public_catalog: true,
      env_keys: ['SYNTHETIC_API_KEY'],
      blurb: 'paid · Synthetic · hosted open models · public model catalogue',
    },
  ),
  nanogpt: new Backend(
    'nanogpt', 'https://api.nano-gpt.com/v1', '',
    {
      public_catalog: true,
      env_keys: ['NANOGPT_API_KEY'],
      blurb: 'paid · NanoGPT · multi-provider router · public model catalogue',
    },
  ),
  aihubmix: new Backend(
    'aihubmix', 'https://api.aihubmix.com/v1', '',
    {
      public_catalog: true,
      env_keys: ['AIHUBMIX_API_KEY'],
      blurb: 'paid · AIHubMix · one key for many models · public model catalogue',
    },
  ),
  ai302: new Backend(
    'ai302', 'https://api.302.ai/v1', '',
    {
      env_keys: ['API302_KEY', '302AI_API_KEY'],
      blurb: 'paid · 302.ai · multi-model API',
    },
  ),
  lmstudio: new Backend(
    'lmstudio', 'https://api.lmstudio.ai/v1', '',
    {
      env_keys: ['LM_STUDIO_API_KEY'],
      blurb: 'paid · LM Studio Cloud · hosted open models',
    },
  ),
  upstage: new Backend(
    'upstage', 'https://api.upstage.ai/v1/solar', '',
    {
      env_keys: ['UPSTAGE_API_KEY'],
      blurb: 'paid · Upstage Solar · OpenAI-compatible endpoint',
    },
  ),
};

const OPENCODE_CATALOG_READY: Promise<void> = (async () => {
  /* The app's own free tier is the gateway: the CLI reads the live catalogue
     from the local service and runs the models with the app's credential.
     Without the app installed, fall back to the direct Zen/Console endpoints. */
  const app_models = await opencodeApp.models();
  const from_app = app_models.length > 0;
  const console_key = !from_app && opencodeAuth.key_kind() === 'console';
  const models = from_app ? app_models
    : console_key ? await opencodeAuth.catalog_account()
      : await opencodeAuth.catalog();
  const offered = from_app ? [...app_models]
    : console_key
      /* Free ids are spent through the OpenCode app; on the Console endpoint
         they come back as a 429 allowance error. */
      ? models.filter((id) => !opencodeAuth.is_free_model(id))
      : [...models];
  if (!from_app && !console_key && opencodeAuth.has_stored()) {
    try {
      for (const id of await opencodeAuth.catalog_paid()) {
        if (!offered.includes(id)) offered.push(id);
      }
    } catch {
      /* paid list is a bonus; the free tier already stands on its own */
    }
  }
  if (offered.length) {
    BACKENDS['opencode'].models = offered;
    if (from_app || console_key) {
      BACKENDS['opencode'].default_model = offered[0];
      BACKENDS['opencode'].cascade = [offered[0]];
      BACKENDS['opencode'].blurb = from_app
        ? 'OpenCode app · free models from its own local service · paid models go through API keys'
        : 'OpenCode app account · Console API key · live account models';
    }
  }
})().catch(() => {
  /* catalog()/catalog_account() already swallow network failures; this only
     guards the update */
});

export async function ensure_opencode_catalog(): Promise<void> {
  await OPENCODE_CATALOG_READY;
}

export async function refresh_opencode_console_catalog(service: 'opencode-console' | 'opencode-go'): Promise<{ ok: boolean; models: string[] }> {
  const models = await opencodeAuth.catalog_console(service);
  BACKENDS[service].models = models;
  BACKENDS[service].cascade = models.length ? [models[0]] : [];
  BACKENDS[service].default_model = models[0] ?? '';
  return { ok: models.length > 0, models };
}

export async function refresh_opencode_gateways(): Promise<void> {
  await Promise.all([
    refresh_opencode_console_catalog('opencode-console'),
    refresh_opencode_console_catalog('opencode-go'),
  ]);
}

export async function refresh_api_gateway_catalog(id: apiGateways.ApiGatewayId): Promise<{ ok: boolean; models: string[] }> {
  const result = await apiGateways.fetch_models(id);
  BACKENDS[id].models = result.models;
  BACKENDS[id].cascade = result.models.length ? [result.models[0]] : [];
  BACKENDS[id].default_model = result.models[0] ?? '';
  if (id === 'cloudflare-gateway') BACKENDS[id].base_url = apiGateways.cloudflare_endpoint();
  return result;
}

export async function refresh_api_gateways(): Promise<void> {
  await Promise.all([
    refresh_api_gateway_catalog('vercel-gateway'),
    refresh_api_gateway_catalog('cloudflare-gateway'),
  ]);
}

export const DEFAULT_BACKEND = 'openrouter';

export function get_backend(name: string): Backend {
  return Object.prototype.hasOwnProperty.call(BACKENDS, name) ? BACKENDS[name] : BACKENDS[DEFAULT_BACKEND];
}

export const _PROVIDER_LABELS: Record<string, string> = {
  openrouter: 'OpenRouter',
  orcarouter: 'OrcaRouter',
  zai: 'Z.AI',
  venice: 'Venice',
  xai: 'xAI',
  openai: 'OpenAI',
  codex: 'Codex',
  anthropic: 'Anthropic',
  gemini: 'Gemini',
  groq: 'Groq',
  deepseek: 'DeepSeek',
  cerebras: 'Cerebras',
  mistral: 'Mistral',
  together: 'Together',
  nvidia: 'NVIDIA',
  sambanova: 'SambaNova',
  fireworks: 'Fireworks',
  huggingface: 'Hugging Face',
  moonshot: 'Moonshot',
  dashscope: 'Alibaba DashScope',
  minimax: 'MiniMax',
  perplexity: 'Perplexity',
  cohere: 'Cohere',
  featherless: 'Featherless',
  chutes: 'Chutes',
  scaleway: 'Scaleway',
  hyperbolic: 'Hyperbolic',
  inference: 'Inference.net',
  friendli: 'Friendli',
  novita: 'Novita',
  modelscope: 'ModelScope',
  vultr: 'Vultr',
  opinference: 'OP Inference',
  infercom: 'Infercom',
  arena: 'Arena',
  requesty: 'Requesty',
  synthetic: 'Synthetic',
  nanogpt: 'NanoGPT',
  aihubmix: 'AIHubMix',
  ai302: '302.ai',
  lmstudio: 'LM Studio',
  upstage: 'Upstage',
};

/** Some endpoints accept the request, answer 200, and only then report the
    failure *inside* the event stream (`data: {"error": {...}}`). Read as a
    normal chunk it looks like an empty answer, so the turn dies with nothing
    to show and no reason to show. Turn it into the same error a non-2xx would
    have produced, so the retry rules and the message the user reads both
    work. */
function _describe_stream_failure(detail: Record<string, any>): Error {
  const message = String(detail['message'] ?? detail['msg'] ?? 'the provider failed mid-stream').trim();
  const code = detail['code'] ?? detail['status'] ?? detail['status_code'];
  const numeric = Number(code);
  const prefix = Number.isFinite(numeric) && numeric >= 100 && numeric <= 599
    ? `Error code: ${Math.trunc(numeric)} - `
    : '';
  const kind = detail['type'] ? String(detail['type']).trim() : '';
  const tail = kind && !message.toLowerCase().includes(kind.toLowerCase()) ? ` (${kind})` : '';
  return new Error(`${prefix}${message}${tail}`);
}

export function _stream_error(chunk: unknown): Error | null {
  if (!chunk || typeof chunk !== 'object') return null;
  const bag = chunk as Record<string, any>;
  const raw = bag['error'];
  /* Anthropic wraps the refusal: {"type":"error","error":{"type":...,"message":...}},
     where the payload inside is the error itself and carries no `error` of its
     own. Everyone else puts it straight on the chunk. */
  if (bag['type'] === 'error') {
    if (raw && typeof raw === 'object') return _describe_stream_failure(raw as Record<string, any>);
    if (typeof raw === 'string' && raw.trim()) return new Error(raw.trim());
    return _describe_stream_failure(bag);
  }
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const text = raw.trim();
    return text ? new Error(text) : null;
  }
  if (typeof raw !== 'object') return null;
  return _describe_stream_failure(raw as Record<string, any>);
}

export function _provider_status(error: unknown): number | null {
  const owners: unknown[] = [error];
  if (error !== null && error !== undefined) owners.push((error as { response?: unknown }).response);
  for (const owner of owners) {
    const value = owner === null || owner === undefined ? undefined : (owner as { status_code?: unknown }).status_code;
    if (value !== undefined && value !== null) {
      try {
        if (typeof value === 'string' && value.trim() === '') throw new Error();
        const parsed = Number(value);
        if (Number.isNaN(parsed)) throw new Error();
        return Math.trunc(parsed);
      } catch {
        continue;
      }
    }
  }
  const text = error instanceof Error ? error.message : String(error);
  const match = /(?:error\s+code|status|code)[^0-9]{0,12}([1-5][0-9]{2})/i.exec(text);
  return match ? Math.trunc(Number(match[1])) : null;
}

/** True for provider errors that mean the conversation no longer fits in the model window. */
export function is_context_limit_error(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const text = raw.toLowerCase().replace(/[_-]+/g, ' ');
  return [
    'context length exceeded', 'context window exceeded', 'maximum context length',
    'context limit exceeded', 'prompt is too long', 'input is too long',
    'too many tokens', 'max context length', 'exceeds the model context',
    'request exceeds the available context', 'prompt tokens exceed',
    'maximum number of tokens', 'context window is too large',
    'reduce the length of the input', 'input length and max tokens exceed',
    'max prompt tokens', 'prompt is too large', 'prompt length exceeded',
    'maximum prompt length', 'requested input exceeds',
  ].some((phrase) => text.includes(phrase));
}

export function context_window_from_error(error: unknown): number | null {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const patterns = [
    /(?:context(?: length| window)?|maximum context length)[^\d]{0,60}([\d,]+)\s*tokens?/i,
    /([\d,]+)\s*tokens?[^\n]{0,60}(?:context|window|limit)/i,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    const value = match ? Number(match[1].replace(/,/g, '')) : 0;
    if (Number.isFinite(value) && value >= 1024 && value <= 2_000_000) return Math.trunc(value);
  }
  return null;
}

export function format_provider_error(error: unknown, backend_name: string): string {
  const backend_key = String(backend_name || 'provider').trim().toLowerCase();
  const to_title = (value: string): string => {
    let out = '';
    let previous_cased = false;
    for (const character of value) {
      const cased = /[A-Za-z]/.test(character);
      if (cased) out += previous_cased ? character.toLowerCase() : character.toUpperCase();
      else out += character;
      previous_cased = cased;
    }
    return out;
  };
  const mapped = Object.prototype.hasOwnProperty.call(_PROVIDER_LABELS, backend_key) ? _PROVIDER_LABELS[backend_key] : undefined;
  const label = mapped ?? (to_title(backend_key) || 'Provider');
  const raw = (error instanceof Error ? error.message : String(error)).split(/\s+/).join(' ').trim().toLowerCase();
  const status = _provider_status(error);
  if (/(?:image|vision|multimodal).{0,80}(?:not supported|unsupported|not enabled|does not support)|(?:not supported|unsupported|not enabled|does not support).{0,80}(?:image|vision|multimodal)/.test(raw)) {
    return `${label} does not support image input for this model. Choose a vision-capable model and try again.`;
  }
  const key_action = `Press Ctrl+P, choose ${backend_key.toUpperCase()}, click it, and paste a fresh key.`;
  if (backend_key === 'codex') {
    const login_failure = status === 401 || ['codex login expired', 'no codex login', 'run `codex login`', 'auth.json is corrupt', 'missing an account id'].some((token) => raw.includes(token));
    if (login_failure) return 'Codex login expired — run `codex login`.';
    if ((status === 400 || status === 404) && ['model is not supported', 'model not supported', 'not supported when using codex', 'invalid model', 'unknown model', 'model not found'].some((token) => raw.includes(token))) {
      return 'Codex does not currently offer the selected model on this ChatGPT login. Pin another Codex model with Ctrl+M.';
    }
    if (status === 400) return 'Codex rejected the request (HTTP 400). Check the selected Codex model and retry.';
    if (status === 403) return 'Codex denied this ChatGPT login or model. Check the subscription permissions.';
    if (status === 429) return 'Codex rate limit reached. Wait briefly, then retry.';
    if (status !== null && status >= 500) return `Codex is temporarily unavailable (HTTP ${status}). Retry shortly.`;
  }
  if (status === 401) {
    const reason = raw.includes('expired') ? 'API key expired' : 'API key was rejected';
    return `${label} ${reason}. ${key_action}`;
  }
  if (raw.includes('free usage limit') && (backend_key === 'opencode' || backend_key === 'opencode-console' || backend_key === 'opencode-go')) {
    /* The account's free allowance is spent, not the model: no key or routing
       change can bring it back, and "rate limit" would send the reader to wait
       a minute instead of to the place where the allowance is renewed. */
    return 'OpenCode free usage limit is reached for this account. Subscribe or top up OpenCode Models credits, then retry.';
  }
  if (status === 402) return `${label} credits are depleted. Add provider credits, then retry.`;
  if (raw.includes('free tier') || raw.includes('fre[eé]tier')) {
    /* OpenCode restricts its free tier to its own app. Saying so plainly is
       the only honest thing to say: retrying cannot get past it, and a bare
       403 would look like a fault in Forge. */
    if (backend_key === 'opencode') {
      return 'OpenCode only serves its free tier from inside the OpenCode app. ' +
        'This model answers there and nowhere else for now.';
    }
  }
  if (raw.includes('within opencode') || raw.includes('from within')) {
    return backend_key === 'opencode'
      ? 'OpenCode only serves this model from inside the OpenCode app.'
      : `${label} refused this request.`;
  }
  if (status === 403) return `${label} denied access for this key or model. Check its provider permissions — NVIDIA also answers 403 when a free endpoint is briefly busy, so retrying is worth it.`;
  if (status === 404 || raw.includes('model not found')) return `${label} does not currently offer the selected model. Pin another model with Ctrl+M.`;
  if (status === 400) {
    if (['invalid model', 'unknown model', 'model not found', 'no endpoints', 'not a valid model', 'model id', 'does not exist'].some((token) => raw.includes(token))) {
      return `${label} does not currently offer the selected model. Pin a live model with Ctrl+M.`;
    }
    if (raw.includes('reasoning_content') || raw.includes('reasoning content')) {
      return `${label} rejected missing reasoning state. Start a new chat or retry with the same reasoning model.`;
    }
    if (['unsupported parameter', 'unknown parameter', 'not supported', 'temperature', 'max_tokens', 'max completion tokens'].some((token) => raw.includes(token))) {
      return `${label} rejected a request parameter for this model. Update the model profile or pin another model.`;
    }
    return `${label} rejected the request (HTTP 400). Check the pinned model and its request settings.`;
  }
  if (status === 429) {
    /* a gateway is throttled by the subscription behind it, so the plan is
       named: "rate limit" on its own reads like a fault in the app rather
       than what it is, which is the tier the login is on */
    if (backend_key === 'codex') {
      const tier = codex_plan().plan;
      if (tier === 'free') {
        return 'Codex rate limit reached, and this login is on the free plan. ' +
          'Free Codex is throttled hard — wait a minute, use another model, or upgrade the plan.';
      }
      if (tier) {
        return `Codex rate limit reached on the ${tier} plan. Wait briefly, then retry.`;
      }
    }
    return `${label} rate limit reached. Wait briefly, then retry.`;
  }
  if (status !== null && status >= 500) return `${label} is temporarily unavailable (HTTP ${status}). Retry shortly.`;
  if (raw.includes('timed out') || raw.includes('timeout')) return `${label} request timed out. Check the connection, then retry.`;
  if (raw.includes('connection') || raw.includes('network')) return `${label} connection failed. Check the network, then retry.`;
  const suffix = status !== null ? ` (HTTP ${status})` : '';
  return `${label} request failed${suffix}. Check the provider key, model, and connection.`;
}

/** true when retrying (same model or another) can never succeed: dead key,
    dead model, or a request the provider will always reject */
export function is_permanent_provider_error(error: unknown): boolean {
  const status = _provider_status(error);
  if (status === 401 || status === 402 || status === 403 || status === 404) return true;
  const raw = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (
    [
      'model not found',
      'unknown model',
      'invalid model',
      'does not exist',
      'no longer exists',
      'model_not_found',
      'model_not_supported',
      'unknown_model',
      'image input is not supported',
      'image input not supported',
      'does not support images',
    ].some((token) => raw.includes(token))
  ) {
    return true;
  }
  if (
    status === 400 &&
    ['not supported', 'no endpoints', 'not a valid model', 'model id'].some((token) => raw.includes(token))
  ) {
    return true;
  }
  return false;
}

export interface ModelEntry {
  id: string;
  /** Explicit free-tier/pricing metadata when the provider publishes it. */
  free?: boolean;
  /** Explicit image-input capability when the provider publishes it. */
  supports_images?: boolean;
}

interface LiveModelCatalog {
  /** the models the provider reported, in the order it returned them */
  models: string[];
  /** epoch ms of the last answer it gave */
  at: number;
  /** models it used to report and does not report any more */
  retired: string[];
  /** Models the provider explicitly reports as free. */
  free_models: string[];
  /** Models the provider explicitly reports as accepting image input. */
  image_models: string[];
}

const _live_models: Map<string, LiveModelCatalog> = new Map<string, LiveModelCatalog>();
const _live_sets: Map<string, Set<string>> = new Map<string, Set<string>>();
const _live_retired: Map<string, Set<string>> = new Map<string, Set<string>>();
/* A catalogue fetched in an earlier session is still the best answer we have
   for a provider that is offline now. It is marked available when it is read
   back, so the picker is never empty merely because the app was restarted. */
const _live_fresh: Set<string> = new Set<string>();

function _live_list(value: unknown): string[] {
  const raw =
    Array.isArray(value)
      ? value
      : value && typeof value === 'object' && !Array.isArray(value) && Array.isArray((value as Record<string, unknown>)['models'])
        ? ((value as Record<string, unknown>)['models'] as unknown[])
        : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const model = String(item ?? '').trim();
    if (!model || seen.has(model) || is_media_only_model(model)) continue;
    seen.add(model);
    out.push(model);
    if (out.length >= 2048) break;
  }
  return out;
}

/** Read one persisted catalogue. It carries the models, the moment they were
    fetched and the ones the provider has dropped since. A plain list is
    accepted too: that is what the first versions wrote. */
function _live_entry(value: unknown): LiveModelCatalog {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const models = _live_list(value);
  const retired: string[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(raw['retired']) ? (raw['retired'] as unknown[]) : []) {
    const model = String(item ?? '').trim();
    if (!model || seen.has(model) || models.includes(model)) continue;
    seen.add(model);
    retired.push(model);
  }
  const at = Number(raw['at']);
  const free_models: string[] = [];
  for (const item of Array.isArray(raw['free_models']) ? (raw['free_models'] as unknown[]) : []) {
    const model = String(item ?? '').trim();
    if (model && models.includes(model) && !free_models.includes(model)) free_models.push(model);
  }
  const image_models: string[] = [];
  for (const item of Array.isArray(raw['image_models']) ? (raw['image_models'] as unknown[]) : []) {
    const model = String(item ?? '').trim();
    if (model && models.includes(model) && !image_models.includes(model)) image_models.push(model);
  }
  return { models, at: Number.isFinite(at) && at > 0 ? at : Date.now(), retired, free_models, image_models };
}

/** Replace the in-memory live catalogues. The config is written by
    `refresh_live_models` and read back here on every start, so the last
    fetched list survives a restart and a provider that is offline keeps its
    models instead of falling back to a frozen table. Gateways are never
    stored: they read their own catalogue through their login. */
export function set_live_models(raw: unknown): void {
  _live_models.clear();
  _live_sets.clear();
  _live_retired.clear();
  _live_fresh.clear();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Object.prototype.hasOwnProperty.call(BACKENDS, name)) continue;
    if (BACKENDS[name].gateway) continue;
    const entry = _live_entry(value);
    if (!entry.models.length) continue;
    _live_models.set(name, entry);
    _live_sets.set(name, new Set(entry.models));
    _live_retired.set(name, new Set(entry.retired));
    _live_fresh.add(name);
  }
}

/** The provider's own catalogue, in the order it returned it. Empty until it
    has answered once; the shipped table remains the fallback. */
export function live_models_for(name: string): string[] {
  return _live_models.get(String(name ?? ''))?.models ?? [];
}

/** Models that a live provider catalogue explicitly marks as free. */
export function live_free_models_for(name: string): string[] {
  return _live_models.get(String(name ?? ''))?.free_models ?? [];
}

/** Models this provider's last live response explicitly marked image-capable. */
export function live_image_models_for(name: string): string[] {
  return _live_models.get(String(name ?? ''))?.image_models ?? [];
}

export function live_catalog_fresh(name: string): boolean {
  return _live_fresh.has(String(name ?? ''));
}

/** The models the provider has dropped since the last answer it gave. */
export function live_retired_for(name: string): string[] {
  return [...(_live_retired.get(String(name ?? '')) ?? new Set<string>())];
}

/** When the provider last answered, epoch ms. Zero when it never did. */
export function live_synced_at(name: string): number {
  return _live_models.get(String(name ?? ''))?.at ?? 0;
}

export function is_live_model(name: string, model: string): boolean {
  return Boolean(_live_sets.get(String(name ?? ''))?.has(String(model ?? '')));
}

/** True for a model the provider used to offer and does not offer any more.
    The pinned model and the backend default are kept regardless: the reader
    may still be pointing at one of them, and an answer that vanishes must not
    silently move their selection. */
export function is_retired_model(name: string, model: string): boolean {
  return Boolean(_live_retired.get(String(name ?? ''))?.has(String(model ?? '')));
}

/** Forget a provider's catalogue: its key is gone, so its models are of no
    use to anyone. */
export function clear_live_models(name: string): void {
  const key = String(name ?? '');
  _live_models.delete(key);
  _live_sets.delete(key);
  _live_retired.delete(key);
  _live_fresh.delete(key);
}

/** Every catalogue in memory, in the shape it is written back to the config:
    the models, the moment they were fetched and the ones the provider has
    dropped. */
export function live_catalog_snapshot(): Record<string, { models: string[]; at: number; retired: string[]; free_models: string[]; image_models: string[] }> {
  const out: Record<string, { models: string[]; at: number; retired: string[]; free_models: string[]; image_models: string[] }> = {};
  for (const [name, entry] of _live_models) {
    out[name] = { models: [...entry.models], at: entry.at, retired: [...entry.retired], free_models: [...entry.free_models], image_models: [...entry.image_models] };
  }
  return out;
}

export interface LiveRefreshResult {
  /** backend -> the models it reported, in the order it returned them */
  updated: Record<string, string[]>;
  /** backend -> the models it no longer reports */
  retired: Record<string, string[]>;
  /** backends that were asked and did not answer */
  failed: string[];
  /** backend -> why it did not answer */
  errors: Record<string, string>;
  /** backends with no key: there was nothing to ask with */
  skipped: string[];
  /** backend -> epoch ms of the answer it gave */
  synced_at: Record<string, number>;
}

function _live_error(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const text = message.trim();
  return text || 'the provider did not answer';
}

/** Whether we still have a usable list from an earlier answer. A failed
    refresh must not empty the picker when that list exists. */
function previous_models(name: string): boolean {
  return Boolean(_live_models.get(String(name ?? ''))?.models.length);
}

/** Ask every configured provider for its live model list. Gateways are
    skipped: Codex and OpenCode reach their models through a login and their
    own catalogue, not through a key on a `/models` endpoint. Providers with
    no key are skipped too — there is nothing to ask with. */
export async function refresh_live_models(verify = true): Promise<LiveRefreshResult> {
  const updated: Record<string, string[]> = {};
  const retired: Record<string, string[]> = {};
  const failed: string[] = [];
  const errors: Record<string, string> = {};
  const skipped: string[] = [];
  const synced_at: Record<string, number> = {};
  await Promise.all(Object.entries(BACKENDS).map(async ([name, backend]) => {
    if (backend.gateway) return;
    const hasKey = backend.has_key();
    if (!hasKey && !backend.public_catalog) {
      _live_fresh.delete(name);
      skipped.push(name);
      return;
    }
    try {
      /* A public catalogue needs no credential. The marker key is stripped
         from the HTTP request below; chat calls still require a real key. */
      const client = open_client(backend, hasKey ? null : PUBLIC_CATALOG_KEY, verify);
      const entries = await client.list_model_entries();
      const seen = new Set<string>();
      const models: string[] = [];
      const freeModels: string[] = [];
      const imageModels: string[] = [];
      for (const entry of entries) {
        const id = String(entry?.id ?? '').trim();
        if (!id || seen.has(id) || is_media_only_model(id)) continue;
        seen.add(id);
        models.push(id);
        if (entry.free === true) freeModels.push(id);
        if (entry.supports_images === true) imageModels.push(id);
        if (models.length >= 2048) break;
      }
      if (!models.length) {
        if (!previous_models(name)) _live_fresh.delete(name);
        failed.push(name);
        errors[name] = 'the provider listed no model';
        return;
      }
      /* what it used to offer and does not offer any more: those rows leave
         the picker, unless they are the pinned model or the backend default */
      const previous = _live_models.get(name);
      const gone = new Set<string>();
      for (const model of previous?.retired ?? []) {
        if (!seen.has(model)) gone.add(model);
      }
      for (const model of previous?.models ?? []) {
        if (!seen.has(model)) gone.add(model);
      }
      const at = Date.now();
      _live_models.set(name, { models, at, retired: [...gone], free_models: freeModels, image_models: imageModels });
      _live_sets.set(name, new Set(models));
      _live_retired.set(name, gone);
      _live_fresh.add(name);
      updated[name] = models;
      if (gone.size) retired[name] = [...gone];
      synced_at[name] = at;
    } catch (error) {
      if (!previous_models(name)) _live_fresh.delete(name);
      failed.push(name);
      errors[name] = _live_error(error);
    }
  }));
  failed.sort();
  skipped.sort();
  return { updated, retired, failed, errors, skipped, synced_at };
}

export function model_choices(
  overlays?: Record<string, string[]> | null,
  protect?: string[] | null,
): ModelChoice[] {
  /* Old versions stored fetched catalogues in custom_models. Do not merge
     those saved snapshots with a provider's current answer. */
  void overlays;
  void protect;
  const out: ModelChoice[] = [];
  for (const [name, be] of Object.entries(BACKENDS)) {
    /* A gateway has no key to hold — it reaches its models through a
       subscription and a local login. Demanding a key there was telling the
       reader to go and paste something that does not exist, so what decides
       usability is the login being present, not a file in the keys folder. */
    const keyed = be.gateway ? gateway_reader(name).connected : be.has_key();
    /* The picker is a list of models the reader can actually call. A provider
       with no key (and a gateway with no login) is not usable, so its models
       stay out of every model list until a credential is saved. */
    if (!keyed) continue;
    const live = live_models_for(name);
    const seen = new Set<string>();
    let catalog: string[] = [];
    /* A successful live catalogue wins. When the provider cannot be reached,
       its shipped list keeps the picker usable rather than showing nothing —
       a network failure is not a statement that the models were retired.
       Gateways and custom providers always own their own list. */
    const discovered = be.gateway || _custom_ids.has(name)
      ? be.models
      : live_catalog_fresh(name)
        ? (live.length ? live : be.models)
        : (be.models.length ? be.models : []);
    for (const model of discovered) {
      if (seen.has(model)) continue;
      seen.add(model);
      catalog.push(model);
    }
    catalog = catalog.filter((model) => !is_media_only_model(model));
    for (const model of catalog) {
      /* A successful live catalogue is authoritative, including for pinned
         and default models. Keeping an exception here made retired IDs
         selectable forever after the provider removed them. */
      if (is_retired_model(name, model)) continue;
      /* A probed refusal is not offered at all. Unknown models stay visible;
         only a server verdict removes a row. */
      if (name === 'opencode' && opencodeAuth.is_refused(model)) continue;
      const uncensored = UNCENSORED_MODELS_BY_BACKEND[name];
      const traits: string[] = uncensored && uncensored.has(model) ? ['uncensored'] : [];
      if (name === 'arena' && live_free_models_for(name).includes(model)) traits.push('Free · 50 €');
      out.push({
        backend: name,
        model,
        tag: be.tag,
        keyed,
        gateway: be.gateway || undefined,
        is_default: model === be.default_model,
        label: `${name} · ${model}`,
        traits,
        search: `${name} ${model} ${traits.join(' ')}`.toLowerCase(),
        price_in: price_for(model)[0],
        price_out: price_for(model)[1],
      });
    }
  }
  return out;
}

export abstract class Client {
  protected _last_usage: Usage | null = null;
  protected _last_finish_reason: string | null = null;
  protected _hidden_text = '';
  /** optional sink for reasoning deltas, set by the caller for the length of
      one stream so an agent turn can interleave thinking with its answer */
  on_reasoning?: (text: string) => void;
  protected _last_visible = '';
  protected _last_hidden = '';
  protected _last_refusal = '';
  protected _last_tool_calls: ToolCall[] = [];

  abstract stream(model: string, system: string | null, messages: ChatMessage[], max_tokens?: number, temperature?: number, json_mode?: boolean, top_p?: number, tools?: ToolDef[] | null, signal?: AbortSignal, effort?: string, onActivity?: () => void): AsyncIterable<string>;

  protected _reset_tools(): void {
    this._last_tool_calls = [];
  }

  protected _note_tool_call(index: number, id: string, name: string, args: string): void {
    let slot = this._last_tool_calls[index];
    if (!slot) {
      slot = { id: '', name: '', arguments: '' };
      this._last_tool_calls[index] = slot;
    }
    if (id) slot.id = String(id);
    if (name) slot.name = String(name);
    if (args) slot.arguments += String(args);
  }

  private async _join(source: AsyncIterable<string>): Promise<string> {
    let text = '';
    for await (const piece of source) text += piece;
    return text.trim();
  }

  async complete(model: string, system: string | null, messages: ChatMessage[], max_tokens = 4000, temperature = 0.9, json_mode = false, top_p = 1, tools: ToolDef[] | null = null, signal?: AbortSignal): Promise<string> {
    this._last_visible = '';
    this._last_hidden = '';
    let text: string;
    try {
      text = await this._join(this.stream(model, system, messages, max_tokens, temperature, json_mode, top_p, tools, signal));
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      text = await this._join(this.stream(model, system, messages, max_tokens, temperature, false, top_p, tools, signal));
    }
    const hidden = String(this._hidden_text ?? '').trim();
    this._last_visible = text;
    this._last_hidden = hidden;
    return text || hidden;
  }

  async list_model_entries(): Promise<ModelEntry[]> {
    const models = await this.list_models();
    return models.map((id) => ({ id }));
  }

  async list_models(): Promise<string[]> {
    return [];
  }

  /* how many output tokens this model accepts, straight from the
     provider's /models metadata — null when it doesn't publish one */
  async live_max_output_tokens(_model: string): Promise<number | null> {
    return null;
  }

  /** Published input/context window from the provider's model catalogue. */
  async live_context_window(_model: string): Promise<number | null> {
    return null;
  }

  last_usage(): Usage | null {
    return this._last_usage;
  }

  last_finish_reason(): string | null {
    return this._last_finish_reason;
  }

  last_reasoning_content(): string {
    return String(this._hidden_text ?? '').trim();
  }

  last_refusal(): string {
    return String(this._last_refusal ?? '').trim();
  }

  last_tool_calls(): ToolCall[] {
    return this._last_tool_calls.filter((call) => Boolean(call && call.name));
  }
}

export class AnthropicClient extends Client {
  private readonly _key: string;
  private readonly _verify: boolean;
  private readonly _base_url: string;

  constructor(key: string, verify = true, base_url = 'https://api.anthropic.com') {
    super();
    this._key = key;
    this._verify = verify;
    this._base_url = String(base_url || 'https://api.anthropic.com').replace(/\/+$/, '');
  }

  private _endpoint(pathname: string): string {
    const suffix = this._base_url.toLowerCase().endsWith('/v1') ? pathname.replace(/^\/v1/, '') : pathname;
    return `${this._base_url}${suffix}`;
  }

  async *stream(model: string, system: string | null, messages: ChatMessage[], max_tokens = 4000, temperature = 0.9, json_mode = false, top_p = 1, tools: ToolDef[] | null = null, signal?: AbortSignal, effort: string = 'medium', onActivity?: () => void): AsyncIterable<string> {
    this._last_usage = null;
    this._last_finish_reason = null;
    this._reset_tools();
    const sys_block = system ? [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }] : undefined;
    /* Claude 4.7+ uses adaptive thinking and output_config.effort. Older Claude
       generations use the explicit token budget API. */
    const thinking_budget = reasoning_budget_for(model, max_tokens, effort);
    const modern_claude = /claude-(?:opus|sonnet|fable|mythos)-[5-9]|claude-(?:opus|sonnet)-4-(?:[7-9]|[1-9][0-9])/i.test(model);
    const level = normalize_effort(effort);
    const thinking = modern_claude
      ? (level === 'off' ? { type: 'disabled' as const } : { type: 'adaptive' as const })
      : thinking_budget === 0 ? { type: 'disabled' as const } : thinking_budget ? { type: 'enabled' as const, budget_tokens: thinking_budget } : null;
    const portable_messages: Array<Record<string, any>> = [];
    for (const message of messages) {
      const role = String(message.role ?? 'user');
      if (role === 'assistant' && message.tool_calls && message.tool_calls.length) {
        const blocks: Array<Record<string, any>> = [];
        if (String(message.content || '').trim()) blocks.push({ type: 'text', text: String(message.content) });
        message.tool_calls.forEach((call, index) => {
          let input: any = {};
          try {
            input = JSON.parse(call.arguments || '{}');
          } catch {
            input = { raw: String(call.arguments || '') };
          }
          if (!input || typeof input !== 'object' || Array.isArray(input)) input = { value: input };
          blocks.push({ type: 'tool_use', id: call.id || `toolu_${index}`, name: call.name, input });
        });
        portable_messages.push({ role: 'assistant', content: blocks });
        continue;
      }
      if (role === 'tool') {
        const block = {
          type: 'tool_result',
          tool_use_id: String(message.tool_call_id || ''),
          content: String(message.content ?? ''),
        };
        const previous = portable_messages[portable_messages.length - 1];
        const grouped =
          previous &&
          previous['role'] === 'user' &&
          Array.isArray(previous['content']) &&
          (previous['content'] as Array<Record<string, any>>).some((entry) => entry && entry['type'] === 'tool_result');
        if (grouped) {
          (previous['content'] as Array<Record<string, any>>).push(block);
        } else {
          portable_messages.push({ role: 'user', content: [block] });
          continue;
        }
        continue;
      }
      const tail = portable_messages[portable_messages.length - 1];
      if (tail && tail['role'] === 'user' && role === 'user') {
        const tail_content = tail['content'];
        const blocks = Array.isArray(tail_content)
          ? [...(tail_content as Array<Record<string, any>>)]
          : (String(tail_content ?? '') ? [{ type: 'text', text: String(tail_content) }] : []);
        if (String(message.content ?? '')) blocks.push({ type: 'text', text: String(message.content) });
        for (const image of message.images ?? []) {
          blocks.push({
            type: 'image',
            source: { type: 'base64', media_type: image.mime_type, data: image.data },
          });
        }
        tail['content'] = blocks;
        continue;
      }
      const blocks: Array<Record<string, any>> = [];
      if (String(message.content ?? '')) blocks.push({ type: 'text', text: String(message.content) });
      for (const image of message.images ?? []) {
        blocks.push({
          type: 'image',
          source: { type: 'base64', media_type: image.mime_type, data: image.data },
        });
      }
      portable_messages.push({ role, content: blocks.length ? blocks : message.content ?? '' });
    }
    const body: Record<string, any> = {
      model,
      max_tokens: credit_safe_completion_tokens(model, max_tokens),
      temperature,
      system: sys_block,
      messages: portable_messages,
      stream: true,
    };
    if (thinking) body['thinking'] = thinking;
    if (modern_claude && level !== 'off') body['output_config'] = { effort: level === 'max' ? 'max' : level };
    if (tools && tools.length) {
      body['tools'] = tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
      }));
    }
    if (top_p > 0 && top_p < 1) body['top_p'] = top_p;
    const response = await httpRequest(this._endpoint('/v1/messages'), {
      method: 'POST',
      headers: {
        'x-api-key': this._key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body,
      verify: this._verify,
      signal,
      onActivity,
      timeout: silence_budget(effort),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Error code: ${response.status} - ${detail}`);
    }
    let input_tokens = 0;
    let output_tokens = 0;
    let cache_read_input_tokens = 0;
    let saw_usage = false;
    for await (const raw of response.events()) {
      let payload: Record<string, any>;
      try {
        payload = JSON.parse(raw);
      } catch {
        continue;
      }
      if (!payload || typeof payload !== 'object') continue;
      const streamed_failure = _stream_error(payload);
      if (streamed_failure) throw streamed_failure;
      const kind = String(payload['type'] ?? '');
      if (kind === 'content_block_start') {
        const block = payload['content_block'];
        if (block && typeof block === 'object' && block['type'] === 'tool_use') {
          const raw_index = Number(payload['index']);
          const index = Number.isFinite(raw_index) ? Math.trunc(raw_index) : this._last_tool_calls.length;
          this._note_tool_call(index, String(block['id'] ?? ''), String(block['name'] ?? ''), '');
        }
        continue;
      }
      if (kind === 'content_block_delta') {
        const delta = payload['delta'] ?? {};
        if (delta['type'] === 'input_json_delta') {
          const partial = String(delta['partial_json'] ?? '');
          if (partial) {
            const raw_index = Number(payload['index']);
            const index = Number.isFinite(raw_index) ? Math.trunc(raw_index) : this._last_tool_calls.length - 1;
            this._note_tool_call(index, '', '', partial);
          }
          continue;
        }
        const piece = delta['text'];
        if (piece) yield String(piece);
        continue;
      }
      try {
        if (kind === 'message_start') {
          const usage = payload['message'] && payload['message']['usage'];
          if (usage && typeof usage === 'object') {
            input_tokens = Math.trunc(Number(usage['input_tokens'] ?? 0));
            output_tokens = Math.trunc(Number(usage['output_tokens'] ?? 0));
            cache_read_input_tokens = Math.trunc(Number(usage['cache_read_input_tokens'] ?? 0));
            saw_usage = true;
          }
        } else if (kind === 'message_delta') {
          const stop_reason = payload['delta'] && payload['delta']['stop_reason'];
          if (stop_reason) this._last_finish_reason = String(stop_reason);
          const usage = payload['usage'];
          if (usage && typeof usage === 'object') {
            if (usage['input_tokens'] !== undefined && usage['input_tokens'] !== null) input_tokens = Math.trunc(Number(usage['input_tokens']));
            if (usage['output_tokens'] !== undefined && usage['output_tokens'] !== null) output_tokens = Math.trunc(Number(usage['output_tokens']));
            if (usage['cache_read_input_tokens'] !== undefined && usage['cache_read_input_tokens'] !== null) cache_read_input_tokens = Math.trunc(Number(usage['cache_read_input_tokens']));
            saw_usage = true;
          }
          if (saw_usage) {
            this._last_usage = {
              input_tokens,
              output_tokens,
              cache_read_input_tokens,
            };
          }
        }
      } catch {
      }
    }
  }

  override async list_model_entries(): Promise<ModelEntry[]> {
    const out: ModelEntry[] = [];
    let after = '';
    for (let page = 0; page < 5; page++) {
      const query = `limit=1000${after ? `&after_id=${encodeURIComponent(after)}` : ''}`;
      const response = await httpRequest(this._endpoint(`/v1/models?${query}`), {
        headers: {
          'x-api-key': this._key,
          'anthropic-version': '2023-06-01',
        },
        verify: this._verify,
        timeout: 10,
      });
      if (!response.ok) {
        throw new Error(`the provider answered ${response.status}`);
      }
      const payload = await response.json<{
        data?: Array<Record<string, any>>;
        has_more?: boolean;
        last_id?: string;
      }>();
      const rows = payload && Array.isArray(payload.data) ? payload.data : [];
      for (const row of rows) {
        const id = String(row?.['id'] ?? '').trim();
        if (!id) continue;
        out.push({ id });
      }
      if (!payload || !payload.has_more || !payload.last_id) break;
      after = String(payload.last_id);
    }
    return out;
  }

  override async list_models(): Promise<string[]> {
    return (await this.list_model_entries()).map((entry) => entry.id);
  }
}

export const _EXTRA: Record<string, string> = { 'HTTP-Referer': 'https://localhost/forge3', 'X-Title': 'forge3' };

/** The `opencode` gateway when the desktop app is installed: its free models
 *  are served by the app itself, through its CLI and local service. */
export class OpenCodeAppClient extends Client {
  private readonly _free: Promise<string[]>;

  constructor() {
    super();
    this._free = opencodeApp.models();
  }

  override async *stream(
    model: string,
    system: string | null,
    messages: ChatMessage[],
    _max_tokens = 4000,
    _temperature = 0.9,
    _json_mode = false,
    _top_p = 1,
    _tools: ToolDef[] | null = null,
    signal?: AbortSignal,
    _effort = 'medium',
    _onActivity?: () => void,
  ): AsyncIterable<string> {
    const id = String(model ?? '').trim();
    const free = await this._free;
    if (!free.includes(id)) {
      throw new Error(`${id} is not a free model of the OpenCode app. Connect an API key for paid models.`);
    }
    /* The CLI takes one message, so the conversation is written out plainly
       in the order Forge already prepared it. */
    const lines: string[] = [];
    if (system && system.trim()) lines.push(system.trim());
    for (const message of messages ?? []) {
      const role = String(message.role ?? 'user');
      const content = typeof message.content === 'string'
        ? message.content
        : JSON.stringify(message.content ?? '');
      lines.push(`${role}: ${content}`);
    }
    yield* opencodeApp.answer(id, lines.join('\n\n'), signal);
  }
}

export class OpenAICompatClient extends Client {
  static readonly _EXTRA: Record<string, string> = _EXTRA;

  private readonly _key: string;
  private readonly _base_url: string;
  private readonly _request_body: Record<string, any>;
  private readonly _verify: boolean;

  /** OpenCode answers 429 when the account's free allowance is spent or its
      Credits balance is empty. That will not clear after a 4-second breath,
      and retrying it four times held the UI on "reading the request" for 40
      seconds. Other providers do use 429 for a busy endpoint, so they keep
      the normal backoff. */
  private _busy_retries(): number {
    try {
      return new URL(this._base_url).hostname.toLowerCase() === 'opencode.ai' ? 0 : 4;
    } catch {
      return 4;
    }
  }

  private readonly _request_headers: Record<string, string>;

  constructor(base_url: string, key: string, verify = true, request_body?: Record<string, object> | null, request_headers?: Record<string, string> | null) {
    super();
    this._base_url = base_url;
    this._key = key;
    this._request_body = { ...(request_body ?? {}) };
    this._request_headers = { ...(request_headers ?? {}) };
    this._verify = verify;
  }

  _gemini_endpoint(model: string): boolean {
    const blob = `${this._base_url} ${model}`.toLowerCase();
    return blob.includes('gemini') || blob.includes('generativelanguage');
  }

  /** NVIDIA has no reasoning knob. Sent one anyway, it does not answer with a
      status: it replies HTTP 200 and puts the refusal *inside* the stream, so
      the turn looks empty and the provider error is never seen. Nemotron and
      the GLM models served there reason on their own, so the parameter is
      simply never built for this endpoint. */
  _takes_reasoning_param(): boolean {
    return !/integrate\.api\.nvidia\.com/.test(String(this._base_url || '').toLowerCase());
  }

  /** Most OpenAI-compatible endpoints stream. An endpoint that answers one
      JSON body can turn streaming off here; the reader below still exposes it
      as the same async iterable. */
  protected _streaming_enabled(_model: string): boolean {
    return true;
  }

  /** Last chance to shape the JSON body for a gateway that needs its own
      metadata envelope around the OpenAI payload. */
  protected _decorate_request_body(body: Record<string, any>, _model: string): Record<string, any> {
    return body;
  }

  /** Extra headers a gateway needs on the chat call itself. */
  protected _request_header_overrides(_model: string): Record<string, string> {
    return {};
  }

  static _model_leaf(model: string): string {
    return String(model || '').split('/').pop()?.toLowerCase() ?? '';
  }

  static _astra_model(model: string): boolean {
    return OpenAICompatClient._model_leaf(model).startsWith('gpt-6-astra');
  }

  static _openai_modern_model(model: string): boolean {
    const leaf = OpenAICompatClient._model_leaf(model).split(':')[0] ?? '';
    return (
      OpenAICompatClient._astra_model(model) ||
      leaf.startsWith('gpt-5') ||
      leaf.startsWith('o1') ||
      leaf.startsWith('o3') ||
      leaf.startsWith('o4')
    );
  }

  static _fable_model(model: string): boolean {
    return OpenAICompatClient._model_leaf(model).startsWith('claude-fable');
  }

  _developer_instruction_model(model: string): boolean {
    return OpenAICompatClient._openai_modern_model(model);
  }

  _msgs(system: string | null, messages: ChatMessage[], model = '', role: string | null = null): Array<Record<string, any>> {
    const resolved_role = role ?? (this._developer_instruction_model(model) ? 'developer' : 'system');
    const mistral_image_data_url = /^https?:\/\/api\.mistral\.ai(?:\/|$)/i.test(this._base_url);
    const prepared: Array<Record<string, any>> = [];
    for (const message of messages) {
      const images = message.images ?? [];
      const content: any = images.length
        ? [
            ...(String(message.content ?? '') ? [{ type: 'text', text: String(message.content) }] : []),
            ...images.map((image) => ({
              type: 'image_url',
              image_url: mistral_image_data_url
                ? `data:${image.mime_type};base64,${image.data}`
                : { url: `data:${image.mime_type};base64,${image.data}` },
            })),
          ]
        : message.content ?? '';
      const item: Record<string, any> = {
        role: message.role ?? 'user',
        content,
      };
      const reasoning = message.reasoning_content;
      const reasoning_model = String(message.reasoning_model || '');
      if (reasoning && (!reasoning_model || reasoning_model === model)) item['reasoning_content'] = reasoning;
      const calls = message.tool_calls;
      if (calls && calls.length) {
        item['tool_calls'] = calls.map((call) => ({
          id: call.id || '',
          type: 'function',
          function: { name: call.name, arguments: call.arguments || '{}' },
        }));
      if (!String(message.content || '').trim() && !images.length) item['content'] = null;
      }
      if (message.tool_call_id) item['tool_call_id'] = message.tool_call_id;
      prepared.push(item);
    }
    const messages_with_system: Array<Record<string, any>> = system ? [{ role: resolved_role, content: system }] : [];
    return messages_with_system.concat(prepared);
  }

  async *stream(model: string, system: string | null, messages: ChatMessage[], max_tokens = 4000, temperature = 0.9, json_mode = false, top_p = 1, tools: ToolDef[] | null = null, signal?: AbortSignal, effort: string = 'medium', onActivity?: () => void): AsyncIterable<string> {
    /* A Zen model documented on /responses is translated there instead of
       being sent to /chat/completions, where it is refused whatever the
       credential. The readings are copied back so usage, finish and reasoning
       behave exactly like a normal stream. */
    if (this._base_url.replace(/\/+$/, '') === opencodeAuth.ZEN_BASE_URL &&
        opencodeAuth.endpoint_for(model) === 'responses') {
      const zen = new ZenResponsesClient(this._key, this._verify);
      zen.on_reasoning = this.on_reasoning;
      yield* zen.stream(model, system, messages, max_tokens, temperature, json_mode, top_p, tools, signal, effort, onActivity);
      this._last_usage = zen.last_usage();
      const finish = zen.last_finish_reason();
      if (finish) this._last_finish_reason = finish;
      const hidden_text = zen.last_reasoning_content();
      if (hidden_text) this._hidden_text = hidden_text;
      for (const call of zen.last_tool_calls()) this._note_tool_call(this._last_tool_calls.length, call.id, call.name, call.arguments);
      const refusal = zen.last_refusal();
      if (refusal) this._last_refusal = refusal;
      return;
    }
    this._last_usage = null;
    this._last_finish_reason = null;
    this._hidden_text = '';
    this._last_refusal = '';
    this._reset_tools();
    const hidden: string[] = [];
    const developer_instruction = this._developer_instruction_model(model);
    const completion_tokens = credit_safe_completion_tokens(model, max_tokens);
    const wants_stream = this._streaming_enabled(model);
    const create_kwargs: Record<string, any> = {
      model,
      messages: this._msgs(system, messages, model),
      stream: wants_stream,
      ...(wants_stream ? { stream_options: { include_usage: true } } : {}),
    };
    if (tools && tools.length) {
      create_kwargs['tools'] = tools.map((tool) => ({
        type: 'function',
        function: { name: tool.name, description: tool.description, parameters: tool.parameters },
      }));
      create_kwargs['tool_choice'] = 'auto';
    }
    const send_top_p = top_p > 0 && top_p < 1;
    if (developer_instruction) {
      create_kwargs['max_completion_tokens'] = completion_tokens;
    } else {
      create_kwargs['max_tokens'] = completion_tokens;
      create_kwargs['temperature'] = temperature;
      if (send_top_p) create_kwargs['top_p'] = top_p;
    }
    const nvidia_endpoint = /integrate\.api\.nvidia\.com/i.test(this._base_url);
    if (nvidia_endpoint) {
      const level = normalize_effort(effort);
      const nvidia_level = level === 'off' ? 'none' : level === 'max' ? 'high' : level;
      /* NVIDIA uses model-specific reasoning controls rather than the generic
         OpenRouter `reasoning` object. `none` disables reasoning where the
         NIM recipe supports it; the template flag covers recipes using the
         common enable_thinking switch. */
      create_kwargs['reasoning_effort'] = nvidia_level;
      if (level === 'off') create_kwargs['chat_template_kwargs'] = { enable_thinking: false };
    }
    const provider_body: Record<string, any> = { ...this._request_body };
    const extra_body: Record<string, any> = { ...provider_body };
    const gemini_endpoint = this._gemini_endpoint(model);
    const gemini_reasoning_budget = gemini_endpoint
      ? (normalize_effort(effort) === 'off'
        ? 0
        : reasoning_budget_for(model, completion_tokens, effort))
      : null;
    if (json_mode) {
      create_kwargs['response_format'] = { type: 'json_object' };
    }
    if (gemini_endpoint) {
      /* Gemini's OpenAI-compatible endpoint accepts reasoning_effort directly;
         the Google-specific thinking_budget object is not part of that API. */
      create_kwargs['reasoning_effort'] = normalize_effort(effort) === 'max' ? 'high' : normalize_effort(effort);
    }
    const reasoning_budget = gemini_endpoint || !this._takes_reasoning_param()
      ? null
      : reasoning_budget_for(model, completion_tokens, effort);
    console.log('[OpenAICompatClient] model:', model, 'effort:', effort, 'reasoning_budget:', reasoning_budget);
    if (reasoning_budget !== null) {
      const direct_openai = /(^|\.)api\.openai\.com(?:\/|$)/i.test(this._base_url);
      if (direct_openai) {
        create_kwargs['reasoning_effort'] = normalize_effort(effort) === 'max' ? 'high' : normalize_effort(effort);
      } else {
        extra_body['reasoning'] = reasoning_budget ? { max_tokens: reasoning_budget } : { enabled: false };
      }
      console.log('[OpenAICompatClient] sending reasoning:', extra_body['reasoning']);
    }
    if (Object.keys(extra_body).length) create_kwargs['extra_body'] = extra_body;
    const attempts: Array<Record<string, any>> = [{ ...create_kwargs }];
    if (json_mode) {
      if (gemini_endpoint && normalize_effort(effort) !== 'off') {
        const portable: Record<string, any> = { ...create_kwargs };
        if (Object.keys(provider_body).length) portable['extra_body'] = provider_body;
        else delete portable['extra_body'];
        attempts.push(portable);
      }
      const bare: Record<string, any> = { ...attempts[attempts.length - 1] };
      delete bare['response_format'];
      attempts.push(bare);
    }
    if (OpenAICompatClient._fable_model(model) && developer_instruction) {
      const classic: Record<string, any> = { ...attempts[attempts.length - 1] };
      classic['messages'] = this._msgs(system, messages, model, 'system');
      delete classic['max_completion_tokens'];
      classic['max_tokens'] = completion_tokens;
      classic['temperature'] = temperature;
      if (send_top_p) classic['top_p'] = top_p;
      attempts.push(classic);
    }
    let response: Awaited<ReturnType<typeof httpRequest>> | undefined;
    let lastError: unknown = null;
    for (const kwargs of attempts) {
      try {
        const { extra_body: body_extra, ...rest } = kwargs;
        const request_body = this._decorate_request_body({ ...rest, ...(body_extra ?? {}) }, model);
        const res = await httpRequest(`${this._base_url.replace(/\/+$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this._key}`,
            'Content-Type': 'application/json',
            ..._EXTRA,
            ...this._request_headers,
            ...this._request_header_overrides(model),
          },
          body: request_body,
          verify: this._verify,
          signal,
          onActivity,
          timeout: silence_budget(effort, this._base_url),
          busyRetries: this._busy_retries(),
        });
        if (res.ok) {
          response = res;
          break;
        }
        const detail = await res.text();
        lastError = new Error(`Error code: ${res.status} - ${detail}`);
      } catch (error) {
        /* a dead network fails every payload shape the same way — the
           request already retried with backoff inside httpRequest, so fail
           fast instead of replaying the call per variant (and let a user
           Stop surface immediately) */
        throw error;
      }
    }
    if (!response) {
      if (lastError) throw lastError;
      throw new Error('judge stream failed');
    }
    try {
      const content_type = response.headers('content-type') || '';
      if (!this._streaming_enabled(model) || /application\/json/i.test(content_type)) {
        const parsed = await this._read_json_response(response, effort);
        for (const piece of parsed.hidden) hidden.push(piece);
        if (parsed.content) yield parsed.content;
        return;
      }
      for await (const raw of response.events()) {
        let chunk: Record<string, any>;
        try {
          chunk = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!chunk || typeof chunk !== 'object') continue;
        const streamed_failure = _stream_error(chunk);
        if (streamed_failure) throw streamed_failure;
        const usage = chunk['usage'];
        if (usage && typeof usage === 'object') {
          const details = usage['prompt_tokens_details'];
          const cached = details && typeof details === 'object' ? Math.trunc(Number(details['cached_tokens'] ?? 0)) : 0;
          this._last_usage = {
            input_tokens: Math.trunc(Number(usage['prompt_tokens'] ?? 0)),
            output_tokens: Math.trunc(Number(usage['completion_tokens'] ?? 0)),
            cache_read_input_tokens: cached,
          };
        }
        const choices = chunk['choices'];
        if (!Array.isArray(choices) || !choices.length) continue;
        const choice = choices[0] ?? {};
        const finish_reason = choice['finish_reason'];
        if (finish_reason) this._last_finish_reason = String(finish_reason);
        const delta = choice['delta'] ?? {};
        const refused = delta['refusal'];
        if (refused) this._last_refusal += String(refused);
        const calls = delta['tool_calls'];
        if (Array.isArray(calls)) {
          for (const entry of calls) {
            if (!entry || typeof entry !== 'object') continue;
            const raw_index = Number((entry as any).index);
            const index = Number.isFinite(raw_index) ? Math.trunc(raw_index) : this._last_tool_calls.length;
            const fn = (entry as any).function && typeof (entry as any).function === 'object' ? (entry as any).function : {};
            this._note_tool_call(
              index,
              (entry as any).id ? String((entry as any).id) : '',
              fn.name ? String(fn.name) : '',
              fn.arguments ? String(fn.arguments) : '',
            );
          }
        }
        const piece = delta['content'];
        if (piece) {
          yield String(piece);
          continue;
        }
        for (const attr of ['reasoning', 'reasoning_content']) {
          const hidden_piece = delta[attr];
          if (hidden_piece) {
            /* Some OpenAI-compatible endpoints (including NVIDIA models with
               no reasoning control) return a separate reasoning channel even
               when the reader selected Off. Keep it out of the chat and the
               saved turn in that case. */
            if (normalize_effort(effort) === 'off') break;
            const text = String(hidden_piece);
            hidden.push(text);
            /* reasoning arrives while the answer is being written: handing it
               over as it comes is what lets a turn read as
               thinking → text → tool → thinking instead of one lump at the end */
            try {
              this.on_reasoning?.(text);
            } catch {
              /* a listener that throws must not break the stream */
            }
            break;
          }
        }
      }
    } finally {
      this._hidden_text = hidden.join('');
    }
  }

  /** Read the one JSON body some compatible endpoints return when streaming
      is off, and expose it through the same fields as the SSE path. */
  private async _read_json_response(
    response: Awaited<ReturnType<typeof httpRequest>>,
    effort: string,
  ): Promise<{ content: string; hidden: string[] }> {
    const raw = await response.text();
    let payload: Record<string, any>;
    try {
      const parsed: unknown = JSON.parse(raw);
      payload = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, any>
        : {};
    } catch {
      throw new Error('the provider returned an unreadable answer');
    }
    const failure = _stream_error(payload);
    if (failure) throw failure;
    const usage = payload['usage'];
    if (usage && typeof usage === 'object') {
      const details = usage['prompt_tokens_details'];
      const cached = details && typeof details === 'object' ? Math.trunc(Number(details['cached_tokens'] ?? 0)) : 0;
      this._last_usage = {
        input_tokens: Math.trunc(Number(usage['prompt_tokens'] ?? 0)),
        output_tokens: Math.trunc(Number(usage['completion_tokens'] ?? 0)),
        cache_read_input_tokens: cached,
      };
    }
    const choices = payload['choices'];
    const choice = Array.isArray(choices) && choices[0] && typeof choices[0] === 'object'
      ? choices[0] as Record<string, any>
      : {};
    if (choice['finish_reason']) this._last_finish_reason = String(choice['finish_reason']);
    const message = choice['message'] && typeof choice['message'] === 'object'
      ? choice['message'] as Record<string, any>
      : {};
    if (message['refusal']) this._last_refusal += String(message['refusal']);
    const calls = message['tool_calls'];
    if (Array.isArray(calls)) {
      for (const entry of calls) {
        if (!entry || typeof entry !== 'object') continue;
        const call = entry as Record<string, any>;
        const fn = call['function'] && typeof call['function'] === 'object' ? call['function'] : {};
        this._note_tool_call(
          this._last_tool_calls.length,
          call['id'] ? String(call['id']) : '',
          fn['name'] ? String(fn['name']) : '',
          fn['arguments'] ? String(fn['arguments']) : '',
        );
      }
    }
    const content_value = message['content'];
    const content = typeof content_value === 'string'
      ? content_value
      : Array.isArray(content_value)
        ? content_value.map((part) => {
          if (typeof part === 'string') return part;
          if (!part || typeof part !== 'object') return '';
          const value = (part as Record<string, any>)['text'];
          return value === undefined || value === null ? '' : String(value);
        }).join('')
        : '';
    const hidden: string[] = [];
    if (normalize_effort(effort) !== 'off') {
      for (const attr of ['reasoning', 'reasoning_content']) {
        const value = message[attr];
        if (!value) continue;
        const text = String(value);
        hidden.push(text);
        try {
          this.on_reasoning?.(text);
        } catch {
          /* a listener that throws must not break the turn */
        }
      }
    }
    return { content, hidden };
  }

  private static readonly _cap_cache = new Map<string, { cap: number; at: number; ttl: number }>();
  private static readonly _context_cache = new Map<string, { cap: number; at: number; ttl: number }>();

  override async live_context_window(model: string): Promise<number | null> {
    const key = `${this._base_url}|${model}`;
    const now = Date.now();
    const hit = OpenAICompatClient._context_cache.get(key);
    if (hit && now - hit.at < hit.ttl) return hit.cap > 0 ? hit.cap : null;
    let cap = 0;
    try {
      const response = await httpRequest(`${this._base_url.replace(/\/+$/, '')}/models`, {
        headers: { Authorization: `Bearer ${this._key}` },
        verify: this._verify,
        timeout: 6,
        busyRetries: this._busy_retries(),
      });
      if (response.ok) {
        const payload = await response.json<{ data?: Array<Record<string, any>> }>();
        const rows = payload && Array.isArray(payload.data) ? payload.data : [];
        const leaf = String(model).split('/').pop() ?? '';
        const leafLow = leaf.toLowerCase();
        const entry = rows.find((row) => row && typeof row.id === 'string' &&
          (row.id === model || (leafLow && row.id.split('/').pop()?.toLowerCase() === leafLow)));
        if (entry) {
          const top = entry['top_provider'] && typeof entry['top_provider'] === 'object' ? entry['top_provider'] : null;
          const limits = entry['limits'] && typeof entry['limits'] === 'object' ? entry['limits']
            : entry['capabilities'] && typeof entry['capabilities'] === 'object' ? entry['capabilities'] : null;
          cap = Math.trunc(Number(top?.['context_length'])) ||
            Math.trunc(Number(entry['context_length'])) ||
            Math.trunc(Number(entry['max_context_length'])) ||
            Math.trunc(Number(entry['max_model_len'])) ||
            Math.trunc(Number(entry['context_window'])) ||
            Math.trunc(Number(entry['max_input_tokens'])) ||
            Math.trunc(Number(limits?.['context_length'])) ||
            Math.trunc(Number(limits?.['max_input_tokens'])) || 0;
          if (!Number.isFinite(cap) || cap < 0 || cap > 2_000_000) cap = 0;
        }
      }
    } catch { cap = 0; }
    OpenAICompatClient._context_cache.set(key, { cap, at: now, ttl: cap > 0 ? 6 * 3600 * 1000 : 60 * 1000 });
    return cap >= 1024 ? cap : null;
  }

  override async live_max_output_tokens(model: string): Promise<number | null> {
    const key = `${this._base_url}|${model}`;
    const now = Date.now();
    const hit = OpenAICompatClient._cap_cache.get(key);
    /* hits are good for hours, misses only for a minute — a single
       transient must not pin the table fallback for half a day */
    if (hit && now - hit.at < hit.ttl) {
      return hit.cap > 0 ? hit.cap : null;
    }
    let cap = 0;
    try {
      const response = await httpRequest(`${this._base_url.replace(/\/+$/, '')}/models`, {
        headers: {
          'Authorization': `Bearer ${this._key}`,
        },
        verify: this._verify,
        timeout: 6,
        busyRetries: this._busy_retries(),
      });
      if (response.ok) {
        const payload = await response.json<{ data?: Array<Record<string, any>> }>();
        const rows = payload && Array.isArray(payload.data) ? payload.data : [];
        const leaf = String(model).split('/').pop() ?? '';
        const leaf_low = leaf.toLowerCase();
        const entry = rows.find(
          (row) =>
            row &&
            typeof row.id === 'string' &&
            (row.id === model ||
              (leaf_low.length > 0 && row.id.split('/').pop()?.toLowerCase() === leaf_low)),
        );
        if (entry) {
          const top =
            entry['top_provider'] && typeof entry['top_provider'] === 'object'
              ? entry['top_provider']
              : null;
          const limits =
            entry['limits'] && typeof entry['limits'] === 'object'
              ? entry['limits']
              : entry['capabilities'] && typeof entry['capabilities'] === 'object'
                ? entry['capabilities']
                : null;
          cap =
            Math.trunc(Number(top && top['max_completion_tokens'])) ||
            Math.trunc(Number(top && top['max_output_tokens'])) ||
            Math.trunc(Number(entry['max_output_tokens'])) ||
            Math.trunc(Number(entry['max_completion_tokens'])) ||
            Math.trunc(Number(entry['output_token_limit'])) ||
            Math.trunc(Number(entry['max_tokens'])) ||
            Math.trunc(Number(limits && limits['max_output_tokens'])) ||
            Math.trunc(Number(limits && limits['max_completion_tokens'])) ||
            0;
          if (!Number.isFinite(cap) || cap < 0) cap = 0;
        }
      }
    } catch {
      cap = 0;
    }
    OpenAICompatClient._cap_cache.set(key, { cap, at: now, ttl: cap > 0 ? 6 * 3600 * 1000 : 60 * 1000 });
    return cap > 0 ? cap : null;
  }

  /** Providers spell their catalogue endpoint in a few ways: some base URLs
      already end in `/v1/models`, some in a slash, and some need no key to read
      the list. Normalise all three before asking. */
  private _catalog_url(): string {
    const base = String(this._base_url ?? '').replace(/\/+$/, '');
    return /\/models$/i.test(base) ? base : `${base}/models`;
  }

  private _catalog_headers(): Record<string, string> {
    /* A public /models route is fetched with a marker key, never as a
       credential: sending `Bearer @public-catalog` makes strict servers 401. */
    if (this._key === PUBLIC_CATALOG_KEY) return {};
    return { 'Authorization': `Bearer ${this._key}` };
  }

  override async list_model_entries(): Promise<ModelEntry[]> {
    const response = await httpRequest(this._catalog_url(), {
      headers: this._catalog_headers(),
      verify: this._verify,
      timeout: 10,
      busyRetries: this._busy_retries(),
    });
    if (!response.ok) {
      throw new Error(`the provider answered ${response.status}`);
    }
    /* Some gateways answer with plain text (a healthcheck) instead of JSON.
       Reading the body as text first turns that into a clear "no models"
       answer rather than an unreadable-JSON exception. */
    let payload: unknown;
    try {
      payload = JSON.parse(await response.text());
    } catch {
      return [];
    }
    const rows: unknown[] = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object'
        ? (() => {
            const bag = payload as Record<string, any>;
            for (const key of ['data', 'models', 'result']) {
              const value = bag[key];
              if (Array.isArray(value)) return value;
              if (value && typeof value === 'object') {
                for (const nested of ['data', 'models', 'result']) {
                  if (Array.isArray(value[nested])) return value[nested];
                }
              }
            }
            return [];
          })()
        : [];
    const out: ModelEntry[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const metadata = row && typeof row === 'object' ? row as Record<string, any> : {};
      const raw = typeof row === 'string' ? row : metadata['id'] ?? metadata['name'] ?? metadata['model'];
      const id = String(raw ?? '').trim();
      if (!id || seen.has(id)) continue;
      /* Catalogue rows also carry embeddings, moderation and image models.
         They would fail a chat call, so they never enter the picker. */
      const task = String(metadata['api'] ?? metadata['task'] ?? metadata['type'] ?? '').toLowerCase();
      if (task && /embed|rerank|image|audio|speech|video|moderation|classif/.test(task)) continue;
      const model = id.startsWith('models/') ? id.slice('models/'.length) : id;
      if (is_media_only_model(model)) continue;
      seen.add(id);
      seen.add(model);
      const pricing = metadata['pricing'] && typeof metadata['pricing'] === 'object'
        ? metadata['pricing'] as Record<string, unknown>
        : {};
      const info = metadata['info'] && typeof metadata['info'] === 'object'
        ? metadata['info'] as Record<string, unknown>
        : {};
      const free = metadata['free'] === true || metadata['is_free'] === true ||
        metadata['free_tier'] === true || metadata['is_free_tier'] === true ||
        pricing['tier'] === 'free' || info['tier'] === 'free' ||
        (['prompt', 'completion', 'input', 'output'].some((key) => {
          const value = Number(pricing[key] ?? metadata[`${key}_price`] ?? metadata[`price_${key}`] ??
            metadata[`input_price`] ?? metadata[`output_price`]);
          return Number.isFinite(value) && value === 0;
        }) && ['prompt', 'completion', 'input', 'output'].some((key) =>
          pricing[key] !== undefined || metadata[`${key}_price`] !== undefined ||
          metadata[`price_${key}`] !== undefined || metadata[`input_price`] !== undefined ||
          metadata[`output_price`] !== undefined));
      const architecture = metadata['architecture'] && typeof metadata['architecture'] === 'object'
        ? metadata['architecture'] as Record<string, unknown>
        : {};
      const capabilities = metadata['capabilities'] && typeof metadata['capabilities'] === 'object'
        ? metadata['capabilities'] as Record<string, unknown>
        : {};
      const inputModalities = [metadata['input_modalities'], architecture['input_modalities'], metadata['modalities']]
        .find((value) => Array.isArray(value)) as unknown[] | undefined;
      const supports_images = Boolean(
        inputModalities?.some((modality) => String(modality).toLowerCase() === 'image') ||
        metadata['supports_images'] === true || metadata['supports_vision'] === true ||
        metadata['vision'] === true ||
        capabilities['images'] === true || capabilities['vision'] === true || capabilities['image_input'] === true,
      );
      out.push({ id: model, free, supports_images });
      if (out.length >= 2048) break;
    }
    return out;
  }

  override async list_models(): Promise<string[]> {
    return (await this.list_model_entries()).map((entry) => entry.id);
  }
}

export class CodexClient extends Client {
  private readonly _verify: boolean;

  constructor(verify = true) {
    super();
    this._verify = verify;
  }

  async *stream(model: string, system: string | null, messages: ChatMessage[], max_tokens = 4000, temperature = 0.9, json_mode = false, top_p = 1, tools: ToolDef[] | null = null, signal?: AbortSignal, effort: string = 'medium', onActivity?: () => void): AsyncIterable<string> {
    void tools;
    this._last_usage = null;
    this._last_finish_reason = null;
    this._hidden_text = '';
    this._last_refusal = '';
    this._reset_tools();
    const hidden: string[] = [];
    const body: Record<string, any> = {
      model: model_leaf(model),
      instructions: String(system ?? ''),
      input: to_input([...(messages ?? [])]),
      stream: true,
      store: false,
      /* the Responses API budget field — without it the turn ignores the
         per-model reply budget entirely */
      max_output_tokens: Math.max(1, Math.trunc(Number(max_tokens) || 4000)),
    };
    body['reasoning'] = { effort: normalize_effort(effort) === 'max' ? 'high' : normalize_effort(effort) };
    if (!body['input']) {
      body['input'] = [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: ' ' }] }];
    }
    try {
      yield* this._stream_once(CODEX_URL, body, hidden, signal, onActivity);
    } finally {
      this._hidden_text = hidden.join('');
    }
  }

  private async *_stream_once(url: string, body: Record<string, any>, hidden: string[], signal?: AbortSignal, onActivity?: () => void): AsyncIterable<string> {
    const [access, account] = await session();
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${access}`,
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'chatgpt-account-id': account,
      'OpenAI-Beta': 'responses=experimental',
      'originator': 'codex_cli_rs',
    };
    const response = await httpRequest(url, {
      method: 'POST',
      headers,
      body,
      verify: this._verify,
      signal,
      onActivity,
    });
    if (response.status === 401) {
      throw new CodexAuthError('Codex login expired — run `codex login`');
    }
    if (response.status >= 400) {
      const raw = await response.text();
      const detail = safe_error_detail(raw);
      const suffix = detail ? ` ${detail}` : '';
      throw new CodexRequestError(`Codex request failed (HTTP ${response.status}).${suffix}`, response.status);
    }
    for await (const raw of response.events()) {
      let payload: Record<string, any>;
      try {
        payload = JSON.parse(raw);
      } catch {
        continue;
      }
      if (!payload || typeof payload !== 'object') continue;
      const kind = String(payload['type'] ?? '');
      if (kind === 'response.failed' || kind === 'error') {
        const detail = safe_error_detail(payload);
        const suffix = detail ? ` ${detail}` : '';
        throw new CodexRequestError(`Codex request failed.${suffix}`);
      }
      const piece = delta_text(payload);
      if (piece) yield piece;
      const hid = hidden_text(payload);
      if (hid && normalize_effort(body['reasoning']?.['effort']) !== 'off') hidden.push(hid);
      if (kind === 'response.completed') {
        let usage: any = null;
        const nested = payload['response'];
        if (nested && typeof nested === 'object' && !Array.isArray(nested)) usage = nested['usage'];
        if (!usage || typeof usage !== 'object' || Array.isArray(usage)) usage = payload['usage'];
        if (usage && typeof usage === 'object' && !Array.isArray(usage)) {
          this._last_usage = {
            input_tokens: Math.trunc(Number(usage['input_tokens'] ?? 0)),
            output_tokens: Math.trunc(Number(usage['output_tokens'] ?? 0)),
            cache_read_input_tokens: Math.trunc(Number(usage['cache_read_input_tokens'] ?? 0)),
          };
        }
        this._last_finish_reason = 'stop';
      }
    }
  }

  override async list_models(): Promise<string[]> {
    return [...CODEX_MODELS];
  }
}

/** A Zen model served on the Responses endpoint (`muse-spark-*-contributor-free`
    today). The endpoint belongs to the model — sending it to /chat/completions
    is a refusal whatever the credential — so the request is translated once,
    here, instead of in every caller. Reuses the generic Responses helpers
    from codexClient; only the URL, key and error words are Zen's. */
export class ZenResponsesClient extends Client {
  private readonly _key: string;
  private readonly _verify: boolean;

  constructor(key: string, verify = true) {
    super();
    this._key = key;
    this._verify = verify;
  }

  async *stream(model: string, system: string | null, messages: ChatMessage[], max_tokens = 4000, temperature = 0.9, json_mode = false, top_p = 1, tools: ToolDef[] | null = null, signal?: AbortSignal, effort: string = 'medium', onActivity?: () => void): AsyncIterable<string> {
    void temperature;
    void json_mode;
    void top_p;
    void tools;
    this._last_usage = null;
    this._last_finish_reason = null;
    this._hidden_text = '';
    this._last_refusal = '';
    this._reset_tools();
    const hidden: string[] = [];
    const body: Record<string, any> = {
      model,
      instructions: String(system ?? ''),
      input: to_input([...(messages ?? [])]),
      stream: true,
      store: false,
      max_output_tokens: Math.max(1, Math.trunc(Number(max_tokens) || 4000)),
    };
    body['reasoning'] = { effort: normalize_effort(effort) === 'max' ? 'high' : normalize_effort(effort) };
    if (!body['input'].length) {
      body['input'] = [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: ' ' }] }];
    }
    const url = `${opencodeAuth.ZEN_BASE_URL.replace(/\/+$/, '')}/responses`;
    const response = await httpRequest(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this._key}`,
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
        ..._EXTRA,
      },
      body,
      verify: this._verify,
      signal,
      onActivity,
      busyRetries: 0,
    });
    if (response.status === 401) {
      throw new Error('the Zen credential was not accepted');
    }
    if (response.status >= 400) {
      const raw = await response.text();
      const detail = safe_error_detail(raw);
      const suffix = detail ? ` ${detail}` : '';
      throw new Error(`Zen request failed (HTTP ${response.status}).${suffix}`);
    }
    try {
      for await (const raw of response.events()) {
        let payload: Record<string, any>;
        try {
          payload = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!payload || typeof payload !== 'object') continue;
        const kind = String(payload['type'] ?? '');
        if (kind === 'response.failed' || kind === 'error') {
          const detail = safe_error_detail(payload);
          const suffix = detail ? ` ${detail}` : '';
          throw new Error(`Zen request failed.${suffix}`);
        }
        const piece = delta_text(payload);
        if (piece) yield piece;
        const hid = hidden_text(payload);
        if (hid && normalize_effort(effort) !== 'off') hidden.push(hid);
        if (kind === 'response.completed') {
          let usage: any = null;
          const nested = payload['response'];
          if (nested && typeof nested === 'object' && !Array.isArray(nested)) usage = nested['usage'];
          if (!usage || typeof usage !== 'object' || Array.isArray(usage)) usage = payload['usage'];
          if (usage && typeof usage === 'object' && !Array.isArray(usage)) {
            this._last_usage = {
              input_tokens: Math.trunc(Number(usage['input_tokens'] ?? 0)),
              output_tokens: Math.trunc(Number(usage['output_tokens'] ?? 0)),
              cache_read_input_tokens: Math.trunc(Number(usage['cache_read_input_tokens'] ?? 0)),
            };
          }
          this._last_finish_reason = 'stop';
        }
      }
    } finally {
      this._hidden_text = hidden.join('');
    }
  }

  override async list_models(): Promise<string[]> {
    return [...BACKENDS['opencode'].models];
  }
}

/** Providers the reader brings themselves. They live in BACKENDS like any
    other, so the model picker, the settings panes, the cascade and the retry
    rules all pick them up without knowing they were added at runtime. The key
    is not here: `Backend.load_key` already reads `keys/<id>.txt`, which is where
    `save_key` puts it. Rebuilt from scratch on every call so an edit or a
    removal cannot leave a ghost behind. */
const _custom_ids = new Set<string>();

function _host_of(base_url: string): string {
  try {
    return new URL(base_url).host;
  } catch {
    return base_url.slice(0, 40);
  }
}

export function register_custom_providers(entries: unknown): string[] {
  for (const id of _custom_ids) delete BACKENDS[id];
  _custom_ids.clear();
  const list = Array.isArray(entries) ? entries : [];
  const names: string[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, any>;
    const id = String(entry['id'] ?? '').trim();
    const base_url = String(entry['base_url'] ?? '').trim();
    const models = Array.isArray(entry['models'])
      ? entry['models'].map((model: unknown) => String(model ?? '').trim()).filter(Boolean)
      : [];
    /* a custom provider may never shadow a shipped one: the shipped tables,
       the cascade and the tests all assume those names mean what they say */
    if (!id || !base_url || !models.length) continue;
    if (Object.prototype.hasOwnProperty.call(BACKENDS, id)) continue;
    BACKENDS[id] = new Backend(id, base_url, models[0], {
      dialect: entry['dialect'] === 'anthropic' ? 'anthropic' : 'openai',
      cascade: [...models],
      models: [...models],
      env_keys: [`${id.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_API_KEY`],
      free: Boolean(entry['free']),
      blurb: `yours · ${models.length} model${models.length > 1 ? 's' : ''} · ${_host_of(base_url)}`,
    });
    _custom_ids.add(id);
    names.push(id);
  }
  return names;
}

export interface GatewayStatus {
  id: string;
  label: string;
  connected: boolean;
  /** the plan the local login reports, e.g. `free`, `plus`, `pro`. null when
      there is no login to read */
  plan: string | null;
  mode: string | null;
  renews: string | null;
  /** every model the gateway could carry */
  offered: string[];
  /** the ones the reader kept switched on */
  selected: string[];
  blurb: string;
  /** plain words for why this gateway cannot work, or '' when it can */
  blocked: string;
  /** true when the thing itself is on this machine, whether or not it is
      signed in. "Not installed" and "installed but not signed in" are
      different problems with different fixes. */
  installed: boolean;
  /** true when the reader disconnected this gateway but its credential is
      still on the machine, so it can be switched back on without pasting it
      again */
  paused: boolean;
}

/** Which gateways are switched on, and what the local login actually allows.
    A gateway is never listed as working on the strength of a key the reader
    pasted: it works or it does not depending on a subscription that lives
    somewhere else, so the honest state is reported rather than assumed. */
/** how to read one gateway's login, without this file knowing the details of
    any of them */
interface GatewayReader {
  connected: boolean;
  installed: boolean;
  plan: string | null;
  mode: string | null;
  until: string | null;
  not_connected: string;
}

const GATEWAY_READERS: Record<string, () => GatewayReader> = {
  codex: () => {
    const info = codex_plan();
    return {
      connected: available(),
      installed: available(),
      plan: info.plan,
      mode: info.mode,
      until: info.until,
      not_connected: 'no ChatGPT login found — run \`codex login\` on this machine',
    };
  },
  opencode: () => {
    const from_app = opencodeApp.available();
    const connected = opencodeAuth.available() || from_app;
    const billed = connected && opencodeAuth.has_stored();
    const console_key = !from_app && opencodeAuth.key_kind() === 'console';
    return {
      connected,
      installed: opencodeAuth.installed() || from_app,
      /* The desktop app serves its own free tier through the local CLI, so
         that is what the gateway means when the app is installed. */
      plan: !connected ? null : from_app ? 'OpenCode app · free models' : console_key ? 'Console API key · pay as you go' : billed ? 'free tier + billed' : 'free tier',
      mode: from_app ? 'app' : console_key ? 'API key' : 'account',
      until: null,
      not_connected: opencodeAuth.installed()
        ? 'the OpenCode app is here but holds no Zen credential — sign in to Zen in it'
        : 'no OpenCode account on this machine — install the app and sign in',
    };
  },
  'opencode-console': () => {
    const connected = Boolean(opencodeAuth.api_key_for('opencode-console'));
    return {
      connected,
      installed: connected || opencodeAuth.installed(),
      plan: connected ? 'Console API key · pay as you go' : null,
      mode: 'API key',
      until: null,
      not_connected: 'connect an OpenCode Console API key with credits',
    };
  },
  'opencode-go': () => {
    const connected = Boolean(opencodeAuth.api_key_for('opencode-go'));
    return {
      connected,
      installed: connected || opencodeAuth.installed(),
      plan: connected ? 'Go API key · subscription access required' : null,
      mode: 'API key',
      until: null,
      not_connected: 'connect an OpenCode Go API key from a Go or Go Plus workspace',
    };
  },
  'vercel-gateway': () => {
    const connected = apiGateways.connected('vercel-gateway');
    return {
      connected, installed: connected, plan: connected ? 'Vercel AI Gateway key' : null,
      mode: 'API key', until: null, not_connected: 'add a Vercel AI Gateway API key',
    };
  },
  'cloudflare-gateway': () => {
    const connected = apiGateways.connected('cloudflare-gateway');
    return {
      connected, installed: connected, plan: connected ? 'Cloudflare AI Gateway token' : null,
      mode: 'API token', until: null, not_connected: 'add Cloudflare account details and an API token',
    };
  },
};

function gateway_reader_raw(name: string): GatewayReader {
  const read = GATEWAY_READERS[name];
  if (read) return read();
  return {
    connected: false,
    installed: false,
    plan: null,
    mode: null,
    until: null,
    not_connected: 'not connected',
  };
}

function gateway_reader(name: string): GatewayReader & { disabled: boolean; available: boolean } {
  const info = gateway_reader_raw(name);
  const disabled = gatewayState.is_disabled(name);
  return {
    ...info,
    /* what is actually on the machine, and what Forge is willing to use */
    available: info.connected,
    disabled,
    connected: info.connected && !disabled,
    plan: disabled ? null : info.plan,
    until: disabled ? null : info.until,
    not_connected: disabled
      ? 'disconnected in Forge — reconnect it to use this gateway'
      : info.not_connected,
  };
}

export function gateway_status(selected: Record<string, string[]> | null | undefined): GatewayStatus[] {
  const out: GatewayStatus[] = [];
  for (const [name, backend] of Object.entries(BACKENDS)) {
    if (!backend.gateway) continue;
    const info = gateway_reader(name);
    const connected = info.connected;
    /* The picker and the gateway switches agree: a probed OpenCode refusal is
       not offered anywhere. A stored switch is kept, so if the server allows
       the model later it returns with the reader's choice intact. */
    const offered = backend.models.filter(
      (model) => !(name === 'opencode' && opencodeAuth.is_refused(model)),
    );
    const keep = selected && typeof selected === 'object' && Array.isArray(selected[name])
      ? selected[name].filter((model): model is string => typeof model === 'string' && offered.includes(model))
      : offered;
let blocked = '';
    if (!connected) {
      blocked = info.not_connected;
    } else if (!offered.length && name === 'opencode') {
      blocked = 'OpenCode restricts free chat models to its own app. Connect OpenCode Console or Go to use models in Forge.';
    } else if (!offered.length && (name === 'opencode-console' || name === 'opencode-go')) {
      blocked = 'no models returned for this account; check the API key and Console or Go access';
    } else if (!offered.length && name === 'vercel-gateway') {
      blocked = 'no models returned; check the Vercel API key and account access';
    } else if (!offered.length && name === 'cloudflare-gateway') {
      blocked = 'no chat models returned; check the Cloudflare account, token permissions, and gateway ID';
    } else if (!keep.length) {
      blocked =
        name === 'opencode' && backend.models.length && !offered.length
          ? 'no usable OpenCode free model right now'
          : 'every model is switched off for this gateway';
    }
    out.push({
      id: name,
      label: name === 'codex' ? 'Codex (ChatGPT)' : name === 'opencode' ? opencodeApp.available() ? 'OpenCode app · free models' : 'OpenCode Zen' : name === 'opencode-console' ? 'OpenCode Console' : name === 'opencode-go' ? 'OpenCode Go' : name === 'vercel-gateway' ? 'Vercel AI Gateway' : name === 'cloudflare-gateway' ? 'Cloudflare AI Gateway' : name,
      connected,
      plan: info.plan,
      mode: info.mode,
      renews: info.until,
      offered,
      selected: keep.length ? keep : offered,
      blurb: name === 'opencode' && opencodeApp.available()
        ? 'OpenCode app · free models from its own local service · paid models go through API keys'
        : name === 'opencode' && opencodeAuth.key_kind() === 'console'
          ? 'OpenCode app account · Console API key · live account models'
          : backend.blurb,
      blocked,
      installed: info.installed,
      paused: info.disabled && info.available,
    });
  }
  return out;
}

/** true when the picker still offers this model on that backend. Used to
    refuse a stale pin before a request instead of waiting for a provider
    timeout on a model it no longer serves. */
export function backend_offers_model(backend: string, model: string): boolean {
  const name = String(backend ?? '').trim();
  const id = String(model ?? '').trim();
  if (!name || !id || !BACKENDS[name]) return false;
  return model_choices().some((choice) => choice.backend === name && choice.model === id);
}

export function is_gateway(name: string): boolean {
  return Boolean(BACKENDS[String(name ?? '')]?.gateway);
}

/** gateway id -> the models the reader left switched on. Absent means the
    gateway offers everything it can, which is the right default: the
    subscription behind it is the limit, not this list. */
let _gateway_models: Record<string, string[]> = {};

export function set_gateway_models(selection: Record<string, string[]> | null | undefined): void {
  _gateway_models = selection && typeof selection === 'object' && !Array.isArray(selection)
    ? { ...selection }
    : {};
}

export function gateway_model_on(backend: string, model: string): boolean {
  const keep = _gateway_models[String(backend ?? '')];
  if (!Array.isArray(keep) || !keep.length) return true;
  return keep.includes(String(model ?? ''));
}

export function custom_provider_ids(): string[] {
  return [..._custom_ids];
}

export function is_custom_provider(name: string): boolean {
  return _custom_ids.has(String(name ?? ''));
}

export function open_client(backend: Backend, key?: string | null, verify = true, session_id?: string): Client {
  if (backend.gateway && gatewayState.is_disabled(backend.name)) {
    throw new Error(`${backend.name} is disconnected — reconnect it in Settings → Gateways`);
  }
  /* The gateway is the app's own free tier: no key is needed in Forge when
     the app is installed and signed in. */
  if (backend.name === 'opencode' && opencodeApp.available()) {
    return new OpenCodeAppClient();
  }
  if (backend.dialect === 'codex') {
    if (!backend.has_key()) throw new Error('no Codex login on this machine — run `codex login`');
    return new CodexClient(verify);
  }
  const resolved = key || backend.load_key();
  if (!resolved) {
    /* the same message as a provider would give here sends the reader after a
       key that does not exist for a gateway */
    if (backend.gateway) {
      const how = backend.name === 'opencode'
        ? 'sign in to Zen in the OpenCode app, or connect it in Settings → Gateways'
        : `connect it in Settings → Gateways`;
      throw new Error(`${backend.name} is not connected — ${how}`);
    }
    const env_keys = `[${backend.env_keys.map((name) => `'${name}'`).join(', ')}]`;
    throw new Error(`no key for backend '${backend.name}' — set one (${path.join(KEYS_DIRS[0], `${backend.name}.txt`)}) or via env ${env_keys}`);
  }
  if (backend.dialect === 'anthropic') return new AnthropicClient(resolved, verify, backend.base_url || undefined);
  const clean_session = String(session_id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  const headers: Record<string, string> = {};
  if ((backend.name === 'opencode-go' || backend.name === 'opencode-console') && clean_session) {
    headers['x-opencode-session'] = clean_session.startsWith('ses_') ? clean_session : `ses_${clean_session}`;
  }
  if (backend.name === 'cloudflare-gateway') Object.assign(headers, apiGateways.cloudflare_gateway_header());
  const base_url = backend.name === 'cloudflare-gateway'
    ? apiGateways.cloudflare_endpoint()
    : backend.name === 'opencode' && opencodeAuth.key_kind() === 'console'
      ? opencodeAuth.CONSOLE_BASE_URL
      : backend.base_url;
  return new OpenAICompatClient(base_url, resolved, verify, backend.request_body, headers);
}
