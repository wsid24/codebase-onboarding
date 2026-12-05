// The row of headline numbers at the top of the dashboard.
import { Card, Group, SimpleGrid, Text, ThemeIcon } from '@mantine/core';
import { IconArrowsSplit2, IconCode, IconFileAlert, IconFiles, IconMathFunction, IconRefreshAlert } from '@tabler/icons-react';
import InfoTip, { EXPLAIN } from './InfoTip';
import { formatNumber } from '../lib/format';

function StatCard({ icon: Icon, label, value, hint, tip }) {
  return (
    <Card padding="md">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
        <Text size="sm" c="dimmed">{label}{tip && <InfoTip text={tip} />}</Text>
        <ThemeIcon size={32} radius="md" variant="light" color="indigo">
          <Icon size={18} stroke={1.7} />
        </ThemeIcon>
      </Group>
      <Text fw={700} fz={26} lh={1.1} mt={2} style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Text>
      {hint && <Text size="xs" c="dimmed" mt={4}>{hint}</Text>}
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
      <StatCard icon={IconFiles} label="Code files" value={formatNumber(stats.files_analysed)} hint={languages} />
      <StatCard icon={IconMathFunction} label="Functions" value={formatNumber(stats.functions)} hint="including methods" />
      <StatCard icon={IconCode} label="Lines of code" value={formatNumber(stats.lines_of_code)} hint="non-blank lines" />
      <StatCard icon={IconArrowsSplit2} label="Dependencies" value={formatNumber(stats.internal_edges)} hint="links between files" tip="How many times one project file imports another (arrows on the map)." />
      <StatCard icon={IconRefreshAlert} label="Circular groups" value={formatNumber(cycles.length)} hint={cycles.length ? 'files that import each other' : 'none found'} tip={EXPLAIN.cycles} />
      <StatCard icon={IconFileAlert} label="Skipped files" value={formatNumber(stats.files_skipped)} hint={stats.files_skipped ? 'could not be read' : 'all files were read'} />
    </SimpleGrid>
  );
}
