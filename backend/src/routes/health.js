// GET /api/health: tells the website whether the backend and the Python analyzer are running.
import { Router } from 'express';
import { getAnalyzerHealth } from '../services/analyzerClient.js';

const router = Router();

router.get('/health', async (req, res) => {
  const analyzer = await getAnalyzerHealth();
  res.json({ backend: 'ok', analyzer });
});

export default router;
