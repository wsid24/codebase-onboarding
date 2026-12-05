// Shared folder paths for the helper scripts (works on Mac, Linux and Windows).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const backendDir = path.join(root, 'backend');
export const frontendDir = path.join(root, 'frontend');
export const analyzerDir = path.join(root, 'analyzer');

// The Python inside analyzer/.venv lives in a different place on Windows.
export const venvPython =
  process.platform === 'win32'
    ? path.join(analyzerDir, '.venv', 'Scripts', 'python.exe')
    : path.join(analyzerDir, '.venv', 'bin', 'python');
