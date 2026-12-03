import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const release = path.join(ROOT, 'release');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const binary = path.join(release, `Forge-${pkg.version}-linux-x64`);
const output = path.join(release, `Forge-${pkg.version}-linux-x64.deb`);
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-deb-'));

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})`);
}

try {
  if (!fs.existsSync(binary)) throw new Error(`Missing executable: ${binary}`);
  const root = path.join(stage, 'root');
  const controlDir = path.join(root, 'DEBIAN');
  const binDir = path.join(root, 'usr', 'lib', 'forge');
  const commandDir = path.join(root, 'usr', 'bin');
  const desktopDir = path.join(root, 'usr', 'share', 'applications');
  fs.mkdirSync(controlDir, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(commandDir, { recursive: true });
  fs.mkdirSync(desktopDir, { recursive: true });
  fs.copyFileSync(binary, path.join(binDir, 'forge'));
  fs.chmodSync(path.join(binDir, 'forge'), 0o755);
  fs.symlinkSync('../lib/forge/forge', path.join(commandDir, 'forge'));
  fs.writeFileSync(path.join(controlDir, 'control'), [
    `Package: forge`,
    `Version: ${pkg.version}`,
    'Section: utils',
    'Priority: optional',
    'Architecture: amd64',
    'Depends: libwebkit2gtk-4.1-0, libxdo3',
    'Maintainer: Forge maintainers',
    'Description: Forge desktop prompt workshop',
    ' A desktop chat application for creating and revising prompts.',
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(desktopDir, 'forge.desktop'), [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Forge',
    'Comment=Forge desktop prompt workshop',
    'Exec=forge',
    'Terminal=false',
    'Categories=Utility;Development;',
    '',
  ].join('\n'));
  fs.mkdirSync(release, { recursive: true });
  run('dpkg-deb', ['--build', '--root-owner-group', root, output]);
  console.log(`[package] created ${output}`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
