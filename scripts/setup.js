// One-time setup for a fresh copy of the project: `npm run setup`.
// Installs Node packages (root, backend, frontend), creates the Python environment
// for the analyzer and installs its packages, and creates backend/.env.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { root, backendDir, frontendDir, analyzerDir, venvPython } from './paths.js';

const isWindows = process.platform === 'win32';

function run(cmd, args, cwd, { shell = false } = {}) {
  console.log(`\n> ${[cmd, ...args].join(' ')}   (in ${path.relative(root, cwd) || '.'})`);
  const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell });
  if (result.status !== 0) {
    console.error(`\nSetup step failed: ${cmd} ${args.join(' ')}`);
    process.exit(1);
  }
}

/** Finds a Python 3.10+ command. Windows usually has `py`, Mac/Linux `python3`. */
function findPython() {
  const candidates = isWindows
    ? [['py', ['-3']], ['python', []], ['python3', []]]
    : [['python3', []], ['python', []]];
  for (const [cmd, prefix] of candidates) {
    const r = spawnSync(cmd, [...prefix, '-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], {
      encoding: 'utf8',
    });
    if (r.status === 0) {
      const [major, minor] = r.stdout.trim().split('.').map(Number);
      if (major === 3 && minor >= 10) return { cmd, prefix };
    }
  }
  return null;
}

// 1. Node packages. On Windows, npm is a .cmd file and needs a shell.
for (const dir of [root, backendDir, frontendDir]) {
  run('npm', ['install'], dir, { shell: isWindows });
}

// 2. Python environment for the analyzer.
if (!existsSync(venvPython)) {
  const python = findPython();
  if (!python) {
    console.error('\nPython 3.10 or newer was not found. Install it from https://www.python.org and run setup again.');
    process.exit(1);
  }
  run(python.cmd, [...python.prefix, '-m', 'venv', '.venv'], analyzerDir);
}
run(venvPython, ['-m', 'pip', 'install', '--upgrade', 'pip'], analyzerDir);
run(venvPython, ['-m', 'pip', 'install', '-r', 'requirements.txt'], analyzerDir);

// 3. Backend settings file.
const envFile = path.join(backendDir, '.env');
if (!existsSync(envFile)) {
  copyFileSync(path.join(backendDir, '.env.example'), envFile);
  console.log('\nCreated backend/.env from backend/.env.example');
}

console.log('\nSetup complete. Start everything with:  npm run dev');
