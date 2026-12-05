// The row of headline numbers at the top of the dashboard.
import { Card, SimpleGrid, Text } from '@mantine/core';
import InfoTip, { EXPLAIN } from './InfoTip';
import { formatNumber } from '../lib/format';

function StatCard({ label, value, hint, tip }) {
  return (
    <Card withBorder padding="md">
      <Text size="sm" c="dimmed">{label}{tip && <InfoTip text={tip} />}</Text>
      <Text fw={600} size="xl" mt={2}>{value}</Text>
      {hint && <Text size="xs" c="dimmed">{hint}</Text>}
    </Card>
  );
}

export default function SummaryCards({ analysis }) {
  const { stats, cycles, ingestion } = analysis;
  const languages = Object.entries(ingestion.by_language ?? {})
    .filter(([, n]) => n > 0)
    .map(([lang, n]) => `${n} ${lang === 'python' ? 'Python' : 'JavaScript'}`)
    .join(' · ');

  return (
    <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
      <StatCard label="Code files" value={formatNumber(stats.files_analysed)} hint={languages} />
      <StatCard label="Functions" value={formatNumber(stats.functions)} hint="including methods" />
      <StatCard label="Lines of code" value={formatNumber(stats.lines_of_code)} hint="non-blank lines" />
      <StatCard label="Dependencies" value={formatNumber(stats.internal_edges)} hint="links between files" tip="How many times one project file imports another (arrows on the map)." />
      <StatCard label="Circular groups" value={formatNumber(cycles.length)} hint={cycles.length ? 'files that import each other' : 'none found'} tip={EXPLAIN.cycles} />
      <StatCard label="Skipped files" value={formatNumber(stats.files_skipped)} hint={stats.files_skipped ? 'could not be read' : 'all files were read'} />
    </SimpleGrid>
  );
}
