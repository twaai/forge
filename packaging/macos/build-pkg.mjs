import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const target = process.argv.find((arg) => arg.startsWith('--target='))?.split('=')[1];
const architectures = {
  'darwin-arm64': ['arm64', 'Forge-arm64.pkg'],
  'darwin-x64': ['x86_64', 'Forge-x64.pkg'],
};
if (process.platform !== 'darwin') throw new Error('Build the macOS package on macOS.');
const selected = architectures[target];
if (!selected) throw new Error('Pass --target=darwin-arm64 or --target=darwin-x64.');

const [architecture, filename] = selected;
const release = path.join(ROOT, 'release');
const binary = path.join(release, `Forge-${pkg.version}-macos-${architecture === 'arm64' ? 'arm64' : 'x64'}`);
const output = path.join(release, `Forge-${pkg.version}-macos-${architecture === 'arm64' ? 'arm64' : 'x64'}-setup.pkg`);
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-pkg-'));

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})`);
}

try {
  if (!fs.existsSync(binary)) throw new Error(`Missing executable: ${binary}`);
  const app = path.join(stage, 'Applications', 'Forge.app');
  const contents = path.join(app, 'Contents');
  const macos = path.join(contents, 'MacOS');
  fs.mkdirSync(macos, { recursive: true });
  fs.copyFileSync(binary, path.join(macos, 'Forge'));
  fs.chmodSync(path.join(macos, 'Forge'), 0o755);
  fs.writeFileSync(path.join(contents, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Forge</string>
<key>CFBundleIdentifier</key><string>com.twaai.forge</string>
<key>CFBundleName</key><string>Forge</string>
<key>CFBundleDisplayName</key><string>Forge</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${pkg.version}</string>
<key>CFBundleVersion</key><string>${pkg.version}</string>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
`);
  fs.writeFileSync(path.join(contents, 'PkgInfo'), 'APPL????');
  fs.mkdirSync(release, { recursive: true });
  run('pkgbuild', [
    '--root', path.join(stage, 'Applications'),
    '--install-location', '/Applications',
    '--identifier', 'com.twaai.forge',
    '--version', pkg.version,
    output,
  ]);
  console.log(`[package] created ${output} (${filename})`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
