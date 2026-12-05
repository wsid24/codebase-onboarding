// Builds the Express app (kept separate from server.js so tests can start it on any port).
// Tests can pass their own job store, cache and job runner.
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import healthRouter from './routes/health.js';
import { createAnalysesRouter } from './routes/analyses.js';
import { createJobStore } from './jobs/jobStore.js';
import { resultCache } from './jobs/resultCache.js';
import { runAnalysis } from './jobs/runAnalysis.js';

export function createApp({ store = createJobStore(), cache = resultCache, run = runAnalysis } = {}) {
  const app = express();
  app.use(cors({ origin: config.frontendOrigin }));
  app.use(express.json());

  app.use('/api', healthRouter);
  app.use('/api', createAnalysesRouter({ store, cache, run }));

  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `No such API route: ${req.method} ${req.originalUrl}` } });
  });

  // Every error becomes the same JSON shape: { error: { code, message } }.
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The request body is not valid JSON.' } });
    }
    if (err.name === 'AppError') {
      return res.status(err.httpStatus).json({ error: { code: err.code, message: err.message } });
    }
    console.error(err);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' } });
  });

  return app;
}
