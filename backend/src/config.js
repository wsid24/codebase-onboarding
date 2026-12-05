// All settings in one place. Values come from backend/.env, with safe defaults.
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Always read backend/.env, whichever folder the command is started from.
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

function number(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const config = {
  port: number(process.env.PORT, 4000),
  analyzerUrl: process.env.ANALYZER_URL || 'http://127.0.0.1:8000',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  githubToken: process.env.GITHUB_TOKEN || '',

  // Finished analyses are saved here as JSON files (instant reload + offline demo).
  cacheDir: process.env.CACHE_DIR || fileURLToPath(new URL('../cache', import.meta.url)),
  analyzerTimeoutS: number(process.env.ANALYZER_TIMEOUT_S, 300),

  // Limits that protect the server from very large repositories (report risk R5).
  limits: {
    maxRepoSizeMb: number(process.env.MAX_REPO_SIZE_MB, 150),
    maxSupportedFiles: number(process.env.MAX_SUPPORTED_FILES, 1500),
    maxFileKb: number(process.env.MAX_FILE_KB, 500),
    cloneTimeoutS: number(process.env.CLONE_TIMEOUT_S, 90),
  },
};
