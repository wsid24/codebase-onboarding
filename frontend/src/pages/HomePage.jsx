// Home page: paste a GitHub link, follow the live progress, or open a saved analysis.
import { useEffect, useState } from 'react';
import {
  Alert, Badge, Box, Button, Card, Checkbox, Container, Group, Loader, SimpleGrid, Stack, Stepper, Text, TextInput, ThemeIcon, Title,
} from '@mantine/core';
import {
  IconAlertTriangle, IconArrowRight, IconBrandGithub, IconChartBar, IconGitCommit, IconHistory, IconListNumbers, IconSparkles, IconTopologyStar3,
} from '@tabler/icons-react';
import { getJob, listAnalyses, startAnalysis } from '../api';
import { formatDate, formatNumber } from '../lib/format';

const EXAMPLES = ['psf/requests', 'pallets/flask', 'pallets/click', 'expressjs/express'];

// What the platform does (shown as four cards under the search box).
const FEATURES = [
  { icon: IconTopologyStar3, title: 'Dependency map', text: 'See which file imports which, as an interactive graph.' },
  { icon: IconChartBar, title: 'Code complexity', text: 'Cyclomatic complexity for every function and file.' },
  { icon: IconListNumbers, title: 'Refactor priority', text: 'A risk score that ranks the files to look at first.' },
  { icon: IconSparkles, title: 'Ask the codebase', text: 'Plain-English answers from the code. Coming in Phase 2.', soon: true },
];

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
    <Card padding="lg">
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

function languagesText(byLanguage = {}) {
  return Object.entries(byLanguage)
    .filter(([, n]) => n > 0)
    .map(([lang, n]) => `${formatNumber(n)} ${lang === 'python' ? 'Python' : 'JavaScript'}`)
    .join(' · ');
}

function RecentAnalyses({ items, onOpen }) {
  if (items === null) return <Loader size="sm" />;
  if (items.length === 0) {
    return <Text size="sm" c="dimmed">No saved analyses yet. Analyse a repository above and it will appear here.</Text>;
  }
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
      {items.map((a) => (
        <Card
          key={a.id}
          padding="md"
          className="app-hover-card"
          component="button"
          type="button"
          onClick={() => onOpen(a.id)}
          style={{ cursor: 'pointer', textAlign: 'left' }}
        >
          <Group gap="xs" wrap="nowrap" mb={6}>
            <IconBrandGithub size={18} stroke={1.6} style={{ flexShrink: 0 }} />
            <Text fw={600} truncate>{a.repo?.owner}/{a.repo?.name}</Text>
          </Group>
          <Text size="sm">
            {formatNumber(a.files_analysed)} code files · {formatNumber(a.functions)} functions
          </Text>
          <Text size="xs" c="dimmed">{languagesText(a.by_language)}</Text>
          <Group gap={6} mt="sm" justify="space-between" wrap="nowrap">
            <Group gap={4} wrap="nowrap">
              <IconGitCommit size={14} stroke={1.6} />
              <Text size="xs" ff="monospace" c="dimmed">{a.repo?.commit_sha?.slice(0, 7)}</Text>
              {a.exclude_tests && <Badge size="xs" variant="light" color="gray" ml={4}>tests skipped</Badge>}
            </Group>
            <Text size="xs" c="dimmed">{formatDate(a.created_at)}</Text>
          </Group>
        </Card>
      ))}
    </SimpleGrid>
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
    <Box style={{ background: 'var(--app-hero-bg)' }}>
      <Container size="lg" py={48}>
        <Stack gap="xl">
          <Stack gap="sm" align="center" ta="center">
            <Badge variant="light" size="lg" radius="xl" tt="none" fw={600}>
              Developer onboarding · static analysis
            </Badge>
            <Title order={1} fz={{ base: 32, sm: 44 }} lh={1.15}>
              Understand any codebase{' '}
              <Text span inherit variant="gradient">in minutes</Text>
            </Title>
            <Text c="dimmed" size="lg" maw={680}>
              Paste a link to a public Python or JavaScript repository. We map how its files depend on each other,
              measure code complexity, and rank the files a new developer should look at first.
            </Text>
          </Stack>

          <Card padding="xl" shadow="md" maw={860} w="100%" mx="auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                analyse();
              }}
            >
              <Stack gap="md">
                <Group align="flex-end" gap="sm" wrap="nowrap">
                  <TextInput
                    label="GitHub repository link"
                    placeholder="https://github.com/owner/repository"
                    size="md"
                    leftSection={<IconBrandGithub size={18} stroke={1.6} />}
                    value={url}
                    onChange={(e) => setUrl(e.currentTarget.value)}
                    disabled={running}
                    style={{ flex: 1 }}
                    data-autofocus
                  />
                  <Button type="submit" size="md" variant="gradient" loading={running} disabled={!url.trim()} rightSection={<IconArrowRight size={18} />}>
                    Analyse
                  </Button>
                </Group>
                <Group justify="space-between" align="flex-start" gap="md">
                  <Checkbox
                    label="Skip test files"
                    description="Leave out files such as test_*.py or *.test.js"
                    checked={excludeTests}
                    onChange={(e) => setExcludeTests(e.currentTarget.checked)}
                    disabled={running}
                  />
                  <Group gap={6}>
                    <Text size="sm" c="dimmed">Try:</Text>
                    {EXAMPLES.map((name) => (
                      <Button
                        key={name}
                        size="compact-sm"
                        variant="light"
                        radius="xl"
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
                </Group>
              </Stack>
            </form>
          </Card>

          {(running || error) && (
            <Box maw={860} w="100%" mx="auto">
              {running && <ProgressSteps job={job} />}
              {error && (
                <Alert
                  color="red"
                  variant="light"
                  radius="lg"
                  icon={<IconAlertTriangle size={20} />}
                  title={ERROR_TITLES[error.code] ?? 'Something went wrong'}
                  withCloseButton
                  onClose={() => setError(null)}
                >
                  {error.message}
                </Alert>
              )}
            </Box>
          )}

          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="md">
            {FEATURES.map((f) => (
              <Card key={f.title} padding="lg" shadow="xs">
                <ThemeIcon size={40} radius="md" variant={f.soon ? 'default' : 'light'} color="indigo">
                  <f.icon size={22} stroke={1.7} />
                </ThemeIcon>
                <Text fw={600} mt="sm">{f.title}</Text>
                <Text size="sm" c="dimmed">{f.text}</Text>
              </Card>
            ))}
          </SimpleGrid>

          <Stack gap="sm">
            <Group gap="xs">
              <IconHistory size={20} stroke={1.7} />
              <Title order={3}>Recent analyses</Title>
            </Group>
            <Text size="sm" c="dimmed" mt={-8}>Saved on this computer, so they open instantly and also work without internet.</Text>
            <RecentAnalyses items={recent} onOpen={onOpen} />
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
