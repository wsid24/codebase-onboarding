// Complexity views: the most complex files, how complex the functions are overall,
// and the most complex functions (with links to the code on GitHub).
import { useMemo } from 'react';
import { BarChart } from '@mantine/charts';
import { Anchor, Stack, Table, Text } from '@mantine/core';
import InfoTip, { EXPLAIN } from './InfoTip';
import { COMPLEXITY_GRADES, fileName, formatNumber, githubUrl, makeLabeler } from '../lib/format';
import { usePalette } from '../lib/theme';

export default function ComplexityCharts({ analysis, files, complexityMode, onSelect }) {
  const palette = usePalette();
  const field = complexityMode === 'max' ? 'complexity_max' : 'complexity_sum';

  const topFiles = useMemo(() => {
    const label = makeLabeler(files.map((f) => f.path));
    return [...files]
      .sort((a, b) => b[field] - a[field])
      .slice(0, 10)
      .map((f) => ({ file: label(f.path), path: f.path, complexity: f[field] }));
  }, [files, field]);

  const functions = useMemo(() => files.flatMap((f) => f.functions.map((fn) => ({ ...fn, path: f.path }))), [files]);

  const grades = useMemo(
    () =>
      COMPLEXITY_GRADES.map((g, i) => {
        const low = i === 0 ? 0 : COMPLEXITY_GRADES[i - 1].max;
        return { level: `${g.label} (${g.grade})`, functions: functions.filter((fn) => fn.complexity > low && fn.complexity <= g.max).length };
      }),
    [functions],
  );

  const topFunctions = useMemo(() => [...functions].sort((a, b) => b.complexity - a.complexity).slice(0, 10), [functions]);

  return (
    <Stack gap="xl" py="sm">
      <Stack gap={4}>
        <Text size="sm" fw={600}>
          Most complex files
          <InfoTip text={`${EXPLAIN.complexity} ${complexityMode === 'max' ? EXPLAIN.complexityMax : EXPLAIN.complexitySum}`} />
        </Text>
        <Text size="xs" c="dimmed">{complexityMode === 'max' ? 'Complexity of each file’s most complex function' : 'All code in the file added up'}</Text>
        <BarChart
          h={Math.max(160, topFiles.length * 30)}
          data={topFiles}
          dataKey="file"
          orientation="vertical"
          series={[{ name: 'complexity', label: 'Complexity', color: palette.chart }]}
          maxBarWidth={18}
          barProps={{ radius: [0, 4, 4, 0], isAnimationActive: false, onClick: (bar) => onSelect(bar.payload.path, true), style: { cursor: 'pointer' } }}
          withBarValueLabel
          valueFormatter={formatNumber}
          valueLabelProps={{ position: 'right', fill: palette.ink, fontSize: 12 }}
          withXAxis={false}
          gridAxis="none"
          yAxisProps={{ width: 150, tickLine: false, axisLine: { stroke: palette.axis } }}
          barChartProps={{ margin: { right: 36 } }}
          textColor={palette.inkSecondary}
          tooltipAnimationDuration={0}
        />
      </Stack>

      <Stack gap={4}>
        <Text size="sm" fw={600}>
          How complex are the functions?
          <InfoTip text="Number of functions at each complexity level. The A-F levels are the ones used by the radon tool: A (1-5) is simple, F (41+) is very hard to test." />
        </Text>
        <Text size="xs" c="dimmed">{functions.length.toLocaleString('en-US')} functions, grouped by cyclomatic complexity</Text>
        <BarChart
          h={200}
          data={grades}
          dataKey="level"
          series={[{ name: 'functions', label: 'Functions', color: palette.chart }]}
          maxBarWidth={24}
          barProps={{ radius: [4, 4, 0, 0], isAnimationActive: false }}
          withBarValueLabel
          valueFormatter={formatNumber}
          valueLabelProps={{ position: 'top', fill: palette.ink, fontSize: 12 }}
          withYAxis={false}
          gridAxis="none"
          xAxisProps={{ tickLine: false, axisLine: { stroke: palette.axis } }}
          barChartProps={{ margin: { top: 20 } }}
          textColor={palette.inkSecondary}
          tooltipAnimationDuration={0}
        />
      </Stack>

      <Stack gap={4}>
        <Text size="sm" fw={600}>Most complex functions</Text>
        <Table verticalSpacing={4} fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Function</Table.Th>
              <Table.Th>File</Table.Th>
              <Table.Th ta="right">Complexity</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {topFunctions.map((fn) => (
              <Table.Tr key={`${fn.path}:${fn.start_line}:${fn.qualname}`}>
                <Table.Td style={{ wordBreak: 'break-all' }}>
                  <Anchor href={githubUrl(analysis.repo, fn.path, fn.start_line, fn.end_line)} target="_blank" rel="noreferrer" size="sm">
                    {fn.qualname}
                  </Anchor>
                </Table.Td>
                <Table.Td style={{ wordBreak: 'break-all' }}>
                  <Anchor component="button" type="button" size="sm" c="var(--mantine-color-text)" onClick={() => onSelect(fn.path, true)} ta="left">
                    {fileName(fn.path)}:{fn.start_line}
                  </Anchor>
                </Table.Td>
                <Table.Td ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>{fn.complexity}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
    </Stack>
  );
}
