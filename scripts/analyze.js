// Try the analysis from the terminal: `npm run analyze -- <github-url or folder>`.
// For a GitHub link this runs the real flow: Node.js downloads and filters the repository,
// then the Python analyzer reads the files Node.js selected. The download is deleted afterwards.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { analyzerDir, venvPython } from './paths.js';

// npm runs scripts from the project root; INIT_CWD is the folder the user typed the command in.
const userDir = process.env.INIT_CWD || process.cwd();
const [target, ...extra] = process.argv.slice(2);
const jsonIndex = extra.indexOf('--json');
if (jsonIndex !== -1 && extra[jsonIndex + 1]) extra[jsonIndex + 1] = path.resolve(userDir, extra[jsonIndex + 1]);
if (!target) {
  console.log('Usage: npm run analyze -- <github-url | folder> [--top 10] [--complexity max|sum] [--weights 0.25,0.25,0.25,0.25] [--json out.json]');
  process.exit(1);
}
if (!existsSync(venvPython)) {
  console.error('Python environment not found. Run "npm run setup" first.');
  process.exit(1);
}

/** Runs the Python CLI on a folder; optionally sends it the file list on stdin. */
function runPythonCli(folder, files) {
  const args = ['-m', 'app.cli', folder, ...extra];
  if (files) args.push('--manifest', '-');
  return new Promise((resolve) => {
    const child = spawn(venvPython, args, { cwd: analyzerDir, stdio: [files ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    if (files) child.stdin.end(JSON.stringify(files.map(({ path: p, language, isTest }) => ({ path: p, language, isTest }))));
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

let exitCode;
if (/github\.com/i.test(target)) {
  const { withRepository } = await import('../backend/src/ingestion/index.js');
  try {
    exitCode = await withRepository(
      target,
      { onProgress: (state, message) => console.log(`[${state}] ${message}...`) },
      async ({ dir, files }) => {
        console.log(`[ANALYSING] Reading ${files.length} code files...`);
        return runPythonCli(dir, files);
      },
    );
  } catch (err) {
    console.error(err.name === 'AppError' ? `Error (${err.code}): ${err.message}` : err);
    exitCode = 1;
  }
} else {
  exitCode = await runPythonCli(path.resolve(userDir, target));
}
process.exit(exitCode);
