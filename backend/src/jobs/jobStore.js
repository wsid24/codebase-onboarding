// Keeps track of analyses while they run. The website asks for a job's state every second.
// States follow the report's state machine (Fig 5.12):
//   VALIDATING -> CLONING -> ANALYSING -> READY   (or ERROR at any step)
// Jobs live in memory only; finished results are saved by resultCache.js.
import { randomUUID } from 'node:crypto';

const FINISHED = new Set(['READY', 'ERROR']);
const MAX_JOBS = 200;

export function createJobStore() {
  const jobs = new Map();

  function removeOldFinishedJobs() {
    for (const [id, job] of jobs) {
      if (jobs.size <= MAX_JOBS) break;
      if (FINISHED.has(job.state)) jobs.delete(id);
    }
  }

  return {
    create({ repoUrl, excludeTests }) {
      const now = new Date().toISOString();
      const job = {
        id: randomUUID(),
        repo_url: repoUrl,
        exclude_tests: excludeTests,
        state: 'VALIDATING',
        message: 'Starting',
        analysis_id: null, // set when READY
        from_cache: false, // true when a saved analysis was reused
        notice: null, // extra information for the user, e.g. "GitHub could not be reached"
        error: null, // { code, message } when ERROR
        created_at: now,
        updated_at: now,
      };
      jobs.set(job.id, job);
      removeOldFinishedJobs();
      return job;
    },

    get(id) {
      return jobs.get(id) ?? null;
    },

    update(id, changes) {
      const job = jobs.get(id);
      if (job) Object.assign(job, changes, { updated_at: new Date().toISOString() });
      return job;
    },

    /** An unfinished job for the same repository and options (so a double click does not start two). */
    findRunning(repoUrl, excludeTests) {
      for (const job of jobs.values()) {
        if (!FINISHED.has(job.state) && job.repo_url === repoUrl && job.exclude_tests === excludeTests) return job;
      }
      return null;
    },
  };
}
