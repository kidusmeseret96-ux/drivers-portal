import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(desktopDir, '..');
const rootDist = path.join(rootDir, 'dist');
const rootBuild = path.join(rootDir, 'build');
const desktopDist = path.join(desktopDir, 'dist');
const desktopBuild = path.join(desktopDir, 'build');
const desktopRelease = path.join(desktopDir, 'release');

if (!fs.existsSync(path.join(rootDist, 'index.html'))) {
  throw new Error('Root dist/index.html not found. Run "npm run build" in the root directory first.');
}

fs.rmSync(desktopDist, { recursive: true, force: true });
fs.cpSync(rootDist, desktopDist, { recursive: true, force: true });

fs.rmSync(desktopBuild, { recursive: true, force: true });
if (fs.existsSync(rootBuild)) {
  fs.cpSync(rootBuild, desktopBuild, { recursive: true, force: true });
} else {
  fs.mkdirSync(desktopBuild, { recursive: true });
  const icoSrc = path.join(rootDir, 'public', 'favicon.ico');
  const pngSrc = path.join(rootDir, 'public', 'pwa-512x512.png');
  if (fs.existsSync(icoSrc)) {
    fs.copyFileSync(icoSrc, path.join(desktopBuild, 'icon.ico'));
  }
  if (fs.existsSync(pngSrc)) {
    fs.copyFileSync(pngSrc, path.join(desktopBuild, 'icon.png'));
  }
}

const builderBin = path.join(
  desktopDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
);

if (!fs.existsSync(builderBin)) {
  execSync('npm install --no-audit --no-fund', { cwd: desktopDir, stdio: 'inherit' });
}

fs.rmSync(desktopRelease, { recursive: true, force: true });

execSync('npx electron-builder --win', {
  cwd: desktopDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    CSC_IDENTITY_AUTO_DISCOVERY: 'false',
  },
});

const builtFiles = fs.existsSync(desktopRelease)
  ? fs.readdirSync(desktopRelease).filter((f) => f.toLowerCase().endsWith('.exe'))
  : [];

if (builtFiles.length === 0) {
  throw new Error('electron-builder completed without generating any .exe files in desktop/release.');
}

console.log('Generated Windows executables:');
for (const file of builtFiles) {
  const sizeMb = (fs.statSync(path.join(desktopRelease, file)).size / (1024 * 1024)).toFixed(1);
  console.log(` - desktop/release/${file} (${sizeMb} MB)`);
}
