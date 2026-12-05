// Runs the analyzer's own Python (analyzer/.venv) with the given arguments, inside analyzer/.
// Example: node scripts/py.js -m pytest -q
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { analyzerDir, venvPython } from './paths.js';

if (!existsSync(venvPython)) {
  console.error('Python environment not found. Run "npm run setup" first.');
  process.exit(1);
}

const child = spawn(venvPython, process.argv.slice(2), { cwd: analyzerDir, stdio: 'inherit' });
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
