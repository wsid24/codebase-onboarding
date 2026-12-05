// All settings in one place. Values come from backend/.env, with safe defaults.
import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 4000,
  analyzerUrl: process.env.ANALYZER_URL || 'http://127.0.0.1:8000',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  githubToken: process.env.GITHUB_TOKEN || '',
};
