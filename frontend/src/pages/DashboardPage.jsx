// Dashboard of one analysis: summary numbers, the dependency map, and a side panel with
// file details, the risk ranking (with live weight sliders), complexity charts and project facts.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Anchor, Autocomplete, Badge, Button, Card, Container, Grid, Group, Loader, Stack, Switch, Tabs, Text, ThemeIcon, Title,
} from '@mantine/core';
import {
  IconArrowLeft, IconBrandGithub, IconChartBar, IconClock, IconExternalLink, IconFileCode, IconGitBranch, IconGitCommit,
  IconInfoCircle, IconListNumbers, IconSearch, IconStar, IconTopologyStar3,
} from '@tabler/icons-react';
import { getAnalysis } from '../api';
import { scoreFiles } from '../lib/risk';
import { formatDate, formatNumber } from '../lib/format';
import { usePalette } from '../lib/theme';
import SummaryCards from '../components/SummaryCards';
import GraphView from '../components/GraphView';
import FileDetails from '../components/FileDetails';
import RiskPanel from '../components/RiskPanel';
import ComplexityCharts from '../components/ComplexityCharts';
import ProjectInfo from '../components/ProjectInfo';
import ChatPlaceholder from '../components/ChatPlaceholder';

function Legend({ selected }) {
  const palette = usePalette();
  const swatch = (color) => ({ width: 14, height: 14, borderRadius: 3, background: color, border: `1px solid ${palette.swatchBorder}` });
  const line = (color) => ({ display: 'inline-block', width: 16, height: 2, background: color, verticalAlign: 'middle' });
  return (
    <Group gap="lg" mt="xs">
      <Group gap={6}>
        <Text size="xs" c="dimmed">Risk</Text>
        {palette.risk.map((s) => (
          <Group key={s.min} gap={4}>
            <span style={swatch(s.fill)} />
            <Text size="xs" c="dimmed">{s.min}-{s.max}</Text>
          </Group>
        ))}
      </Group>
      <Text size="xs" c="dimmed">Arrow A → B: A imports B</Text>
      {selected && (
        <Group gap="md">
          <Group gap={6}><span style={line(palette.uses)} /><Text size="xs" c="dimmed">uses (imports)</Text></Group>
          <Group gap={6}><span style={line(palette.usedBy)} /><Text size="xs" c="dimmed">used by</Text></Group>
        </Group>
      )}
    </Group>
  );
}

/** One small fact under the repository name, with an icon. */
function Meta({ icon: Icon, children }) {
  return (
    <Group gap={4} wrap="nowrap">
      <Icon size={15} stroke={1.6} color="var(--mantine-color-dimmed)" />
      <Text size="sm" c="dimmed">{children}</Text>
    </Group>
  );
}

export default function DashboardPage({ id, notice, onDismissNotice }) {
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);

  const [weights, setWeights] = useState(null);
  const [complexityMode, setComplexityMode] = useState('max');
  const [showTests, setShowTests] = useState(false); // start with the project's own code
  const [hideIsolated, setHideIsolated] = useState(true);
  const [selectedPath, setSelectedPath] = useState(null);
  const [focus, setFocus] = useState(null); // { path } to move the map to
  const [tab, setTab] = useState('ranking');
  const [search, setSearch] = useState('');

  useEffect(() => {
    getAnalysis(id)
      .then((result) => {
        setAnalysis(result);
        setWeights(result.risk_config.weights);
        setComplexityMode(result.risk_config.complexity_mode);
      })
      .catch((err) => setError(err));
  }, [id]);

  // Risk scores with the current slider weights (recomputed instantly in the browser).
  const scores = useMemo(
    () => (analysis && weights ? scoreFiles(analysis.files, weights, complexityMode) : null),
    [analysis, weights, complexityMode],
  );

  // The filters scope everything below them: the map, the ranking and the charts.
  const files = useMemo(() => (analysis ? analysis.files.filter((f) => showTests || !f.is_test) : []), [analysis, showTests]);
  const visibleEdges = useMemo(() => {
    if (!analysis) return [];
    const visible = new Set(files.map((f) => f.path));
    return analysis.edges.filter((e) => visible.has(e.source) && visible.has(e.target));
  }, [analysis, files]);
  const mapFiles = useMemo(() => {
    if (!hideIsolated) return files;
    const linked = new Set(visibleEdges.flatMap((e) => [e.source, e.target]));
    return files.filter((f) => linked.has(f.path));
  }, [files, visibleEdges, hideIsolated]);

  const select = useCallback((path, moveMap = false) => {
    setSelectedPath(path);
    if (path) setTab('details');
    if (path && moveMap) setFocus({ path });
  }, []);

  if (error) {
    return (
      <Container size="sm" py="xl">
        <Alert color="red" variant="light" radius="lg" title="Could not open this analysis">
          {error.message} <Anchor href="#/">Back to the start page</Anchor>
        </Alert>
      </Container>
    );
  }
  if (!analysis || !scores) {
    return (
      <Group justify="center" py={80}>
        <Loader />
        <Text c="dimmed">Loading the analysis...</Text>
      </Group>
    );
  }

  const { repo } = analysis;
  const testCount = analysis.files.filter((f) => f.is_test).length;
  const selectedFile = analysis.files.find((f) => f.path === selectedPath) ?? null;

  return (
    <Container fluid px="lg" py="lg" maw={1640}>
      <Stack gap="md">
        <Card padding="lg">
          <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
            <Group gap="md" align="flex-start" wrap="nowrap">
              <ThemeIcon size={48} radius="md" variant="gradient" visibleFrom="xs">
                <IconBrandGithub size={28} stroke={1.6} />
              </ThemeIcon>
              <Stack gap={4}>
                <Group gap="xs">
                  <Title order={2} lh={1.2}>
                    <Anchor href={repo.url} target="_blank" rel="noreferrer" c="var(--mantine-color-text)" inherit>
                      {repo.owner}/{repo.name}
                    </Anchor>
                  </Title>
                  {analysis.options?.exclude_tests && <Badge variant="light" color="gray" tt="none">test files skipped</Badge>}
                </Group>
                {repo.description && <Text c="dimmed">{repo.description}</Text>}
                <Group gap="md" mt={2}>
                  <Meta icon={IconGitCommit}>
                    <Text span ff="monospace" inherit>{repo.commit_sha.slice(0, 7)}</Text>
                  </Meta>
                  {repo.default_branch && <Meta icon={IconGitBranch}>{repo.default_branch}</Meta>}
                  {repo.stars != null && <Meta icon={IconStar}>{formatNumber(repo.stars)} stars</Meta>}
                  <Meta icon={IconClock}>analysed {formatDate(analysis.created_at)}</Meta>
                </Group>
              </Stack>
            </Group>
            <Group gap="xs" wrap="nowrap">
              <Button component="a" href={repo.url} target="_blank" rel="noreferrer" variant="default" leftSection={<IconExternalLink size={16} />} visibleFrom="md">
                GitHub
              </Button>
              <Button component="a" href="#/" variant="light" leftSection={<IconArrowLeft size={16} />}>
                Analyse another
              </Button>
            </Group>
          </Group>
        </Card>

        {notice && (
          <Alert color="blue" variant="light" radius="lg" icon={<IconInfoCircle size={20} />} withCloseButton onClose={onDismissNotice}>
            {notice}
          </Alert>
        )}

        <SummaryCards analysis={analysis} />

        <Group gap="lg">
          <Autocomplete
            placeholder="Find a file..."
            aria-label="Find a file"
            leftSection={<IconSearch size={16} />}
            data={files.map((f) => f.path)}
            limit={12}
            value={search}
            onChange={setSearch}
            onOptionSubmit={(path) => {
              select(path, true);
              setSearch('');
            }}
            w={340}
          />
          <Switch label="Show test files" checked={showTests} onChange={(e) => setShowTests(e.currentTarget.checked)} />
        </Group>

        <Grid gutter="md">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Card padding="md">
              <Group justify="space-between" mb="sm">
                <Group gap="sm" wrap="nowrap" align="flex-start">
                  <ThemeIcon size={32} radius="md" variant="light" color="indigo">
                    <IconTopologyStar3 size={18} stroke={1.7} />
                  </ThemeIcon>
                  <div>
                    <Text fw={600}>Dependency map</Text>
                    <Text size="xs" c="dimmed">
                      {mapFiles.length} files · {visibleEdges.length} links
                      {!showTests && testCount > 0 && ` · ${testCount} test files hidden`}. Click a file to see what it uses and what uses it.
                      Scroll to zoom, drag to move; the square button at the bottom left shows the whole map.
                    </Text>
                  </div>
                </Group>
                <Switch size="sm" label="Hide files with no links" checked={hideIsolated} onChange={(e) => setHideIsolated(e.currentTarget.checked)} />
              </Group>
              {mapFiles.length > 0 ? (
                <GraphView files={mapFiles} edges={visibleEdges} scores={scores} selectedPath={selectedPath} onSelect={select} focus={focus} />
              ) : (
                <Text size="sm" c="dimmed" py="xl" ta="center">No links between files to draw. Turn off "Hide files with no links" to see every file.</Text>
              )}
              <Legend selected={Boolean(selectedPath)} />
            </Card>
          </Grid.Col>

          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Card padding="md">
              <Tabs value={tab} onChange={setTab} keepMounted={false}>
                <Tabs.List grow>
                  <Tabs.Tab value="details" leftSection={<IconFileCode size={16} />}>File details</Tabs.Tab>
                  <Tabs.Tab value="ranking" leftSection={<IconListNumbers size={16} />}>Risk ranking</Tabs.Tab>
                  <Tabs.Tab value="complexity" leftSection={<IconChartBar size={16} />}>Complexity</Tabs.Tab>
                  <Tabs.Tab value="project" leftSection={<IconInfoCircle size={16} />}>Project</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="details">
                  <FileDetails
                    file={selectedFile}
                    analysis={analysis}
                    score={selectedFile ? scores.get(selectedFile.path) : null}
                    weights={weights}
                    complexityMode={complexityMode}
                    onSelect={select}
                    totalFiles={analysis.files.length}
                  />
                </Tabs.Panel>
                <Tabs.Panel value="ranking">
                  <RiskPanel
                    files={files}
                    scores={scores}
                    selectedPath={selectedPath}
                    onSelect={select}
                    weights={weights}
                    onWeightsChange={setWeights}
                    complexityMode={complexityMode}
                    onComplexityModeChange={setComplexityMode}
                  />
                </Tabs.Panel>
                <Tabs.Panel value="complexity">
                  <ComplexityCharts analysis={analysis} files={files} complexityMode={complexityMode} onSelect={select} />
                </Tabs.Panel>
                <Tabs.Panel value="project">
                  <ProjectInfo analysis={analysis} onSelect={select} />
                </Tabs.Panel>
              </Tabs>
            </Card>
          </Grid.Col>
        </Grid>

        <ChatPlaceholder />
      </Stack>
    </Container>
  );
}
