// Builds the Express app (kept separate from server.js so tests can start it on any port).
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import healthRouter from './routes/health.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.frontendOrigin }));
  app.use(express.json());

  app.use('/api', healthRouter);

  return app;
}
