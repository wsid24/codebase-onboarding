// Terminal tool to try ingestion without the website.
// Usage (from the backend folder):
//   node src/cli.js <github-url> [--exclude-tests] [--list] [--keep]
//     --exclude-tests  skip test files
//     --list           print every code file found
//     --keep           keep the downloaded folder and print its path (for testing the analyzer)
import { existsSync } from 'node:fs';
import { withRepository } from './ingestion/index.js';

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--'));
const flags = new Set(args.filter((a) => a.startsWith('--')));

if (!url) {
  console.log('Usage: node src/cli.js <github-url> [--exclude-tests] [--list] [--keep]');
  process.exit(1);
}

const options = {
  excludeTests: flags.has('--exclude-tests'),
  keep: flags.has('--keep'),
  onProgress: (state, message) => console.log(`[${state}] ${message}...`),
};

function row(label, value) {
  console.log(`${label.padEnd(14)}: ${value}`);
}

try {
  const startedAt = Date.now();
  let tempDir;

  await withRepository(url, options, async ({ repo, dir, files, stats }) => {
    tempDir = dir;
    const removedDirs = Object.entries(stats.skippedDirs).map(([name, n]) => `${name} (${n})`).join(', ') || 'none';
    const skipped = Object.entries(stats.skipped).filter(([, n]) => n > 0).map(([why, n]) => `${why}: ${n}`).join(', ') || 'none';
    const others = Object.entries(stats.otherExtensions)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([ext, n]) => `${ext} ${n}`)
      .join(', ');

    console.log('');
    row('Repository', `${repo.owner}/${repo.repo}${repo.stars != null ? `  (${repo.stars.toLocaleString()} stars)` : ''}`);
    if (repo.description) row('Description', repo.description);
    row('Checked via', repo.checkedVia === 'github-api' ? 'GitHub API' : 'git (API unavailable)');
    row('Commit', repo.commitSha.slice(0, 7));
    row('Download time', `${(stats.cloneMs / 1000).toFixed(1)} s`);
    row('All files', stats.totalFiles);
    row('Code files', `${stats.supportedFiles}  (Python: ${stats.byLanguage.python}, JavaScript: ${stats.byLanguage.javascript})`);
    row('Test files', `${stats.testFiles} ${stats.excludeTests ? '(excluded)' : '(included)'}`);
    row('Junk folders', removedDirs);
    row('Skipped files', skipped);
    row('Other files', others || 'none');

    if (flags.has('--list')) {
      console.log('\nCode files:');
      for (const f of files) console.log(`  ${f.language.padEnd(10)} ${f.isTest ? '[test] ' : ''}${f.path}`);
    }
  });

  console.log('');
  if (options.keep) {
    row('Temp folder', `kept at ${tempDir}`);
  } else {
    row('Temp folder', existsSync(tempDir) ? 'STILL EXISTS (cleanup failed)' : 'deleted');
  }
  row('Total time', `${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
} catch (err) {
  if (err.name === 'AppError') {
    console.error(`\nError (${err.code}): ${err.message}`);
  } else {
    console.error('\nUnexpected error:', err);
  }
  process.exit(1);
}
