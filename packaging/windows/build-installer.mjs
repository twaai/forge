import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const [major, minor] = String(pkg.version).split('.');
const appMajorMinor = `${major}.${minor}`;
const appExe = path.join(ROOT, 'release', `Forge-${appMajorMinor}-windows-x64.exe`);
const script = path.join(HERE, 'forge.iss');

if (process.platform !== 'win32') {
  console.error('[installer] Build the Windows installer on Windows.');
  process.exit(1);
}
if (!fs.existsSync(appExe)) {
  console.error(`[installer] Missing ${path.relative(ROOT, appExe)}. Run npm run pack:exe first.`);
  process.exit(1);
}

const candidates = [
  process.env.ISCC,
  path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Inno Setup 6', 'ISCC.exe'),
  process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Inno Setup 6', 'ISCC.exe'),
  'ISCC.exe',
].filter(Boolean);
const compiler = candidates.find((candidate) => candidate === 'ISCC.exe' || fs.existsSync(candidate));
if (!compiler) {
  console.error('[installer] Inno Setup 6 was not found. Install it or set the ISCC environment variable.');
  process.exit(1);
}

const result = spawnSync(compiler, [
  `-DAppVersion=${pkg.version}`,
  script,
], { cwd: ROOT, stdio: 'inherit', windowsHide: true });
if (result.error) {
  console.error(`[installer] ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
