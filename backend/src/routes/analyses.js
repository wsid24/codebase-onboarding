// The analysis API used by the website.
//   POST /api/analyze         { repo_url, exclude_tests? } -> 202 { job_id }   (starts a job)
//   GET  /api/jobs/:id        the job's state: VALIDATING | CLONING | ANALYSING | READY | ERROR
//   GET  /api/analyses        saved analyses, newest first ("recent analyses")
//   GET  /api/analyses/:id    one full saved analysis
import { Router } from 'express';
import { AppError } from '../errors.js';
import { parseGitHubUrl } from '../ingestion/validator.js';

export function createAnalysesRouter({ store, cache, run }) {
  const router = Router();

  router.post('/analyze', (req, res) => {
    const repoUrl = req.body?.repo_url;
    const excludeTests = req.body?.exclude_tests === true;
    if (typeof repoUrl !== 'string' || !repoUrl.trim()) {
      throw new AppError('INVALID_URL', 'Please enter a GitHub repository link.');
    }
    const { url } = parseGitHubUrl(repoUrl); // a wrong link is reported at once (400)

    // If the same repository is already being analysed (e.g. a double click), reuse that job.
    let job = store.findRunning(url, excludeTests);
    if (!job) {
      job = store.create({ repoUrl: url, excludeTests });
      // The job runs in the background; the website follows it with GET /api/jobs/:id.
      run(job, { store, cache }).catch((err) => console.error(err));
    }
    res.status(202).json({ job_id: job.id });
  });

  router.get('/jobs/:id', (req, res) => {
    const job = store.get(req.params.id);
    if (!job) throw new AppError('JOB_NOT_FOUND', 'This analysis was not found. The server may have been restarted; please start it again.');
    res.json(job);
  });

  router.get('/analyses', async (req, res) => {
    res.json(await cache.list());
  });

  router.get('/analyses/:id', async (req, res) => {
    const result = await cache.load(req.params.id);
    if (!result) throw new AppError('ANALYSIS_NOT_FOUND', 'This saved analysis was not found.');
    res.json(result);
  });

  return router;
}
