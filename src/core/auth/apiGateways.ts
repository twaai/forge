import * as fs from 'node:fs';
import * as path from 'node:path';
import { forge_dir } from '../../paths';
import { writePrivateFile } from '../secretFiles';

export type ApiGatewayId = 'vercel-gateway' | 'cloudflare-gateway';

export interface CloudflareGatewayCredential {
  account_id: string;
  gateway_id: string;
  api_token: string;
}

function file_for(id: ApiGatewayId): string {
  return path.join(forge_dir(), 'keys', `${id}.json`);
}

function read_json(id: ApiGatewayId): Record<string, any> | null {
  try {
    const value = JSON.parse(fs.readFileSync(file_for(id), 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

export function connected(id: ApiGatewayId): boolean {
  if (id === 'vercel-gateway') return Boolean(String(read_json(id)?.api_key ?? '').trim());
  const value = read_json(id);
  return Boolean(String(value?.account_id ?? '').trim() && String(value?.gateway_id ?? '').trim() && String(value?.api_token ?? '').trim());
}

export function load_vercel_key(): string {
  return String(read_json('vercel-gateway')?.api_key ?? '').trim();
}

export function load_cloudflare(): CloudflareGatewayCredential | null {
  const value = read_json('cloudflare-gateway');
  if (!value) return null;
  const account_id = String(value['account_id'] ?? '').trim();
  const gateway_id = String(value['gateway_id'] ?? '').trim();
  const api_token = String(value['api_token'] ?? '').trim();
  return account_id && gateway_id && api_token ? { account_id, gateway_id, api_token } : null;
}

export function connect(id: ApiGatewayId, raw: string): void {
  if (id === 'vercel-gateway') {
    const api_key = String(raw ?? '').trim();
    if (api_key.length < 16 || /\s/.test(api_key)) throw new Error('Paste a valid Vercel AI Gateway API key.');
    writePrivateFile(file_for(id), JSON.stringify({ api_key }));
    return;
  }
  let value: unknown;
  try { value = JSON.parse(String(raw ?? '')); }
  catch { throw new Error('Paste Cloudflare connection details as JSON.'); }
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const account_id = String(input['account_id'] ?? '').trim();
  const gateway_id = String(input['gateway_id'] ?? '').trim();
  const api_token = String(input['api_token'] ?? '').trim();
  if (!/^[a-f0-9]{32}$/i.test(account_id)) throw new Error('Cloudflare account_id must be a 32-character account ID.');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(gateway_id)) throw new Error('Cloudflare gateway_id is invalid.');
  if (api_token.length < 20 || /\s/.test(api_token)) throw new Error('Cloudflare api_token is invalid.');
  writePrivateFile(file_for(id), JSON.stringify({ account_id, gateway_id, api_token }));
}

export function disconnect(id: ApiGatewayId): void {
  try { fs.rmSync(file_for(id), { force: true }); } catch { /* already disconnected */ }
}

function list_ids(body: any): string[] {
  const result = body?.result;
  const rows = Array.isArray(body?.data) ? body.data
    : Array.isArray(body?.models) ? body.models
      : Array.isArray(result) ? result
        : Array.isArray(result?.data) ? result.data : [];
  const ids: string[] = [];
  for (const row of rows as unknown[]) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, any>;
    const task = String(item['task']?.['name'] ?? item['task'] ?? '').toLowerCase();
    if (task && !/(text generation|text-generation|chat|conversational)/.test(task)) continue;
    const id = String(item['id'] ?? item['name'] ?? item['model'] ?? '').trim();
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

async function get_json(url: string, token: string): Promise<{ ok: boolean; models: string[] }> {
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json', authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return { ok: false, models: [] };
    const body = await response.json();
    return { ok: true, models: list_ids(body) };
  } catch { return { ok: false, models: [] }; }
}

export async function fetch_models(id: ApiGatewayId): Promise<{ ok: boolean; models: string[] }> {
  if (id === 'vercel-gateway') {
    const key = load_vercel_key();
    return key ? get_json('https://ai-gateway.vercel.sh/v1/models', key) : { ok: false, models: [] };
  }
  const config = load_cloudflare();
  if (!config) return { ok: false, models: [] };
  const models: string[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const query = new URLSearchParams({ format: 'openrouter', hide_experimental: 'true', per_page: '100', page: String(page) });
    const response = await get_json(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.account_id)}/ai/models/search?${query}`, config.api_token);
    if (!response.ok) return { ok: false, models: [] };
    for (const model of response.models) if (!models.includes(model)) models.push(model);
    if (response.models.length < 100) break;
  }
  return { ok: models.length > 0, models };
}

export function cloudflare_endpoint(): string {
  const value = load_cloudflare();
  return value ? `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(value.account_id)}/ai/v1` : '';
}

export function cloudflare_gateway_header(): Record<string, string> {
  const value = load_cloudflare();
  return value ? { 'cf-aig-gateway-id': value.gateway_id } : {};
}
