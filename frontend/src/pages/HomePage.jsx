// Home page: paste a GitHub link, follow the live progress, or open a saved analysis.
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Checkbox, Container, Group, Loader, Stack, Stepper, Table, Text, TextInput, Title } from '@mantine/core';
import { getJob, listAnalyses, startAnalysis } from '../api';
import { formatDate, formatNumber } from '../lib/format';

const EXAMPLES = ['psf/requests', 'pallets/flask', 'pallets/click', 'expressjs/express'];

// The job states from the backend, in order (report Fig 5.12).
const STEPS = [
  { state: 'VALIDATING', label: 'Check link', description: 'Is it a public repository?' },
  { state: 'CLONING', label: 'Download', description: 'Get the latest code' },
  { state: 'ANALYSING', label: 'Analyse', description: 'Read code, build the graph' },
  { state: 'READY', label: 'Ready', description: 'Open the dashboard' },
];

const ERROR_TITLES = {
  INVALID_URL: "That link doesn't look right",
  REPO_NOT_FOUND_OR_PRIVATE: 'Repository not found',
  REPO_TOO_LARGE: 'Repository too large',
  TOO_MANY_FILES: 'Repository too large',
  NO_SUPPORTED_FILES: 'No Python or JavaScript files',
  NETWORK_ERROR: "Can't reach GitHub",
  CLONE_TIMEOUT: 'Download took too long',
  CLONE_FAILED: 'Download failed',
  ANALYZER_UNAVAILABLE: 'Analysis service is not running',
  BACKEND_DOWN: 'Main server is not running',
  JOB_NOT_FOUND: 'Analysis was interrupted',
};

function ProgressSteps({ job }) {
  const active = Math.max(0, STEPS.findIndex((s) => s.state === job.state));
  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Stepper active={active} size="sm" allowNextStepsSelect={false}>
          {STEPS.map((s) => (
            <Stepper.Step key={s.state} label={s.label} description={s.description} loading={job.state === s.state && s.state !== 'READY'} />
          ))}
        </Stepper>
        <Group gap="xs">
          <Loader size="xs" />
          <Text size="sm" c="dimmed">{job.message}...</Text>
        </Group>
      </Stack>
    </Card>
  );
}

function RecentAnalyses({ items, onOpen }) {
  if (items === null) return <Loader size="sm" />;
  if (items.length === 0) {
    return <Text size="sm" c="dimmed">No saved analyses yet. Analyse a repository above and it will appear here.</Text>;
  }
  return (
    <Table highlightOnHover verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Repository</Table.Th>
          <Table.Th>Commit</Table.Th>
          <Table.Th ta="right">Code files</Table.Th>
          <Table.Th ta="right">Functions</Table.Th>
          <Table.Th>Analysed</Table.Th>
          <Table.Th />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {items.map((a) => (
          <Table.Tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => onOpen(a.id)}>
            <Table.Td>
              <Group gap="xs">
                <Text fw={500} size="sm">{a.repo?.owner}/{a.repo?.name}</Text>
                {a.exclude_tests && <Badge size="xs" variant="light" color="gray">tests skipped</Badge>}
              </Group>
            </Table.Td>
            <Table.Td><Text size="sm" ff="monospace">{a.repo?.commit_sha?.slice(0, 7)}</Text></Table.Td>
            <Table.Td ta="right">{formatNumber(a.files_analysed)}</Table.Td>
            <Table.Td ta="right">{formatNumber(a.functions)}</Table.Td>
            <Table.Td><Text size="sm" c="dimmed">{formatDate(a.created_at)}</Text></Table.Td>
            <Table.Td ta="right"><Button size="xs" variant="light">Open</Button></Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

export default function HomePage({ onOpen }) {
  const [url, setUrl] = useState('');
  const [excludeTests, setExcludeTests] = useState(false);
  const [job, setJob] = useState(null); // the running job
  const [error, setError] = useState(null); // { code, message }
  const [recent, setRecent] = useState(null);

  useEffect(() => {
    listAnalyses().then(setRecent).catch(() => setRecent([]));
  }, []);

  // Ask the backend for the job's state every 0.7 s until it is READY or ERROR.
  const jobId = job?.id;
  useEffect(() => {
    if (!jobId) return undefined;
    let stopped = false;
    const poll = async () => {
      try {
        const current = await getJob(jobId);
        if (stopped) return;
        if (current.state === 'READY') {
          onOpen(current.analysis_id, current.notice);
        } else if (current.state === 'ERROR') {
          setJob(null);
          setError(current.error);
        } else {
          setJob(current);
          timer = setTimeout(poll, 700);
        }
      } catch (err) {
        if (!stopped) {
          setJob(null);
          setError({ code: err.code, message: err.message });
        }
      }
    };
    let timer = setTimeout(poll, 300);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [jobId, onOpen]);

  async function analyse(link = url) {
    setError(null);
    try {
      const { job_id: id } = await startAnalysis(link.trim(), excludeTests);
      setJob({ id, state: 'VALIDATING', message: 'Checking the repository link' });
    } catch (err) {
      setError({ code: err.code, message: err.message });
    }
  }

  const running = Boolean(job);

  return (
    <Container size="md" py="xl">
      <Stack gap="lg">
        <div>
          <Title order={2}>Analyse a GitHub repository</Title>
          <Text c="dimmed">
            Paste a link to a public Python or JavaScript repository. We map how its files depend on each other,
            measure code complexity, and rank the files a new developer should look at first.
          </Text>
        </div>

        <Card withBorder padding="lg">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              analyse();
            }}
          >
            <Stack gap="md">
              <Group align="flex-end" gap="sm" wrap="nowrap">
                <TextInput
                  label="Repository link"
                  placeholder="https://github.com/owner/repository"
                  value={url}
                  onChange={(e) => setUrl(e.currentTarget.value)}
                  disabled={running}
                  style={{ flex: 1 }}
                  data-autofocus
                />
                <Button type="submit" loading={running} disabled={!url.trim()}>
                  Analyse
                </Button>
              </Group>
              <Checkbox
                label="Skip test files"
                description="Leave out files such as test_*.py or *.test.js"
                checked={excludeTests}
                onChange={(e) => setExcludeTests(e.currentTarget.checked)}
                disabled={running}
              />
              <Group gap="xs">
                <Text size="sm" c="dimmed">Try an example:</Text>
                {EXAMPLES.map((name) => (
                  <Button
                    key={name}
                    size="compact-sm"
                    variant="default"
                    disabled={running}
                    onClick={() => {
                      const link = `https://github.com/${name}`;
                      setUrl(link);
                      analyse(link);
                    }}
                  >
                    {name}
                  </Button>
                ))}
              </Group>
            </Stack>
          </form>
        </Card>

        {running && <ProgressSteps job={job} />}

        {error && (
          <Alert color="red" variant="light" title={ERROR_TITLES[error.code] ?? 'Something went wrong'} withCloseButton onClose={() => setError(null)}>
            {error.message}
          </Alert>
        )}

        <Card withBorder padding="lg">
          <Stack gap="sm">
            <div>
              <Title order={4}>Recent analyses</Title>
              <Text size="sm" c="dimmed">Saved on this computer, so they open instantly and also work without internet.</Text>
            </div>
            <RecentAnalyses items={recent} onOpen={onOpen} />
          </Stack>
        </Card>
      </Stack>
    </Container>
  );
}
