import * as fs from 'node:fs';
import * as path from 'node:path';
import { forge_dir } from '../paths';

declare const require: ((id: string) => unknown) | undefined;

interface SeaApi {
  isSea?: () => boolean;
  getAsset?: (name: string) => unknown;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  body: string;
  dir: string;
  source: 'bundled' | 'user' | 'unknown';
}

function parse_skill(id: string, content: string, dir: string): Skill | null {
  const frontmatter = content.match(/^\s*---\s*\n([\s\S]*?)\n---/);
  let name = '';
  let description = '';
  if (frontmatter) {
    const fm = frontmatter[1];
    const nameMatch = fm.match(/^name:\s*(.+)$/m);
    const descMatch = fm.match(/^description:\s*(.+)$/m);
    if (nameMatch) name = nameMatch[1].trim();
    if (descMatch) description = descMatch[1].trim();
  }
  const body = content.replace(/^\s*---\s*\n[\s\S]*?\n---\s*\n/, '').trim();
  return { id, name: name || id, description: description || '(no description)', body, dir, source: 'unknown' };
}

function read_skill_file(dir: string): Skill | null {
  const file = path.join(dir, 'SKILL.md');
  if (!fs.existsSync(file)) return null;
  return parse_skill(path.basename(dir), fs.readFileSync(file, 'utf8'), dir);
}

function sea_asset_text(name: string): string | null {
  try {
    if (typeof require !== 'function') return null;
    const sea = require('node:sea') as SeaApi;
    if (!sea?.isSea?.() || !sea.getAsset) return null;
    const data = sea.getAsset(name);
    if (typeof data === 'string') return data;
    if (data instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(data));
    if (ArrayBuffer.isView(data)) {
      return new TextDecoder().decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    }
  } catch {
    /* normal Node runs do not expose SEA assets */
  }
  return null;
}

function scan_embedded_skills(): Skill[] | null {
  const index = sea_asset_text('skills/index.json');
  if (index === null) return null;
  try {
    const ids = JSON.parse(index) as unknown;
    if (!Array.isArray(ids)) return [];
    const skills: Skill[] = [];
    for (const value of ids) {
      if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) continue;
      const content = sea_asset_text(`skills/${value}/SKILL.md`);
      if (content === null) continue;
      const skill = parse_skill(value, content, `embedded:skills/${value}`);
      if (skill) {
        skill.source = 'bundled';
        skills.push(skill);
      }
    }
    return skills;
  } catch {
    return [];
  }
}

function scan_skills_dir(root: string, source: 'bundled' | 'user'): Skill[] {
  if (!fs.existsSync(root)) return [];
  const skills: Skill[] = [];
  try {
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const skillDir = path.join(root, entry.name);
      const skill = read_skill_file(skillDir);
      if (skill) {
        skill.source = source;
        skills.push(skill);
      }
    }
  } catch {
    /* ignore */
  }
  return skills;
}

export function bundled_skills_dir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'skills'),
    path.resolve(process.cwd(), '..', 'skills'),
    path.join(path.dirname(process.execPath), 'skills'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0]!;
}

export function user_skills_dir(): string {
  return path.join(forge_dir(), 'skills');
}

export function list_skills(): Skill[] {
  const bundled = scan_embedded_skills() ?? scan_skills_dir(bundled_skills_dir(), 'bundled');
  const user = scan_skills_dir(user_skills_dir(), 'user');
  const byId = new Map<string, Skill>();
  for (const skill of bundled) byId.set(skill.id, skill);
  for (const skill of user) byId.set(skill.id, skill);
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function skill_by_id(id: string): Skill | null {
  return list_skills().find(s => s.id === id) ?? null;
}

export function skills_catalogue(): string {
  const skills = list_skills();
  if (!skills.length) return 'No skills available.';
  return skills.map(s => `- ${s.id}: ${s.name} — ${s.description}`).join('\n');
}

export function create_skill(id: string, name: string, description: string, body: string): string {
  const dir = path.join(user_skills_dir(), id);
  if (fs.existsSync(dir)) {
    throw new Error(`skill "${id}" already exists`);
  }
  fs.mkdirSync(dir, { recursive: true });
  const frontmatter = `---
name: ${name}
description: ${description}
---
`;
  const content = frontmatter + '\n' + body.trim() + '\n';
  fs.writeFileSync(path.join(dir, 'SKILL.md'), content, 'utf8');
  return dir;
}

export function delete_skill(id: string): boolean {
  const userDir = path.join(user_skills_dir(), id);
  if (!fs.existsSync(userDir)) return false;
  fs.rmSync(userDir, { recursive: true, force: true });
  return true;
}
