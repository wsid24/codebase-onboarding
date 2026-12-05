// Risk ranking: the weight sliders (report Eq. 5.2) and the sortable table of files.
// Moving a slider recomputes every score in the browser, so the ranking updates instantly.
import { useMemo, useState } from 'react';
import { Button, Group, SegmentedControl, Slider, Stack, Table, Text, UnstyledButton } from '@mantine/core';
import InfoTip, { EXPLAIN } from './InfoTip';
import { DEFAULT_WEIGHTS, normalizeWeights } from '../lib/risk';
import { riskPoints } from '../lib/format';
import { riskStep, usePalette } from '../lib/theme';

const WEIGHT_LABELS = [
  { key: 'complexity', label: 'Complexity', tip: EXPLAIN.complexity },
  { key: 'fan_in', label: 'Used by (fan-in)', tip: EXPLAIN.fan_in },
  { key: 'fan_out', label: 'Uses (fan-out)', tip: EXPLAIN.fan_out },
  { key: 'betweenness', label: 'Betweenness', tip: EXPLAIN.betweenness },
];

function WeightControls({ weights, onWeightsChange, complexityMode, onComplexityModeChange }) {
  const shares = normalizeWeights(weights);
  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Text size="sm" fw={600}>How much each metric counts</Text>
        <Button size="compact-xs" variant="subtle" onClick={() => onWeightsChange({ ...DEFAULT_WEIGHTS })}>
          Reset to equal
        </Button>
      </Group>
      {WEIGHT_LABELS.map((w) => (
        <div key={w.key}>
          <Group justify="space-between" mb={2}>
            <Text size="sm">{w.label}<InfoTip text={w.tip} /></Text>
            <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(shares[w.key] * 100)}%</Text>
          </Group>
          <Slider
            value={Math.round(weights[w.key] * 100)}
            onChange={(v) => onWeightsChange({ ...weights, [w.key]: v / 100 })}
            min={0}
            max={100}
            step={5}
            label={null}
            size="sm"
            thumbLabel={`${w.label} weight`}
          />
        </div>
      ))}
      <div>
        <Text size="sm" mb={4}>File complexity means<InfoTip text={`${EXPLAIN.complexityMax} ${EXPLAIN.complexitySum}`} /></Text>
        <SegmentedControl
          size="xs"
          fullWidth
          value={complexityMode}
          onChange={onComplexityModeChange}
          data={[
            { value: 'max', label: 'Most complex function' },
            { value: 'sum', label: 'All code added up' },
          ]}
        />
      </div>
    </Stack>
  );
}

const COLUMNS = [
  { key: 'rank', label: '#', align: 'left' },
  { key: 'path', label: 'File', align: 'left' },
  { key: 'risk', label: 'Risk', align: 'right' },
  { key: 'complexity', label: 'Cx', align: 'right', tip: EXPLAIN.complexity },
  { key: 'fan_in', label: 'In', align: 'right', tip: EXPLAIN.fan_in },
  { key: 'fan_out', label: 'Out', align: 'right', tip: EXPLAIN.fan_out },
];

export default function RiskPanel({ files, scores, selectedPath, onSelect, ...controls }) {
  const palette = usePalette();
  const [sort, setSort] = useState({ key: 'rank', desc: false });
  const complexityField = controls.complexityMode === 'max' ? 'complexity_max' : 'complexity_sum';

  const rows = useMemo(() => {
    const value = {
      rank: (f) => scores.get(f.path).risk_rank,
      path: (f) => f.path,
      risk: (f) => scores.get(f.path).risk_score,
      complexity: (f) => f[complexityField],
      fan_in: (f) => f.fan_in,
      fan_out: (f) => f.fan_out,
    }[sort.key];
    const sorted = [...files].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = x < y ? -1 : x > y ? 1 : scores.get(a.path).risk_rank - scores.get(b.path).risk_rank;
      return sort.desc ? -order : order;
    });
    return sorted;
  }, [files, scores, sort, complexityField]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: ['risk', 'complexity', 'fan_in', 'fan_out'].includes(key) }));

  return (
    <Stack gap="md" py="sm">
      <WeightControls {...controls} />
      <Table.ScrollContainer minWidth={360} maxHeight={430}>
        <Table stickyHeader highlightOnHover verticalSpacing={4} fz="sm">
          <Table.Thead>
            <Table.Tr>
              {COLUMNS.map((c) => (
                <Table.Th key={c.key} ta={c.align} style={{ whiteSpace: 'nowrap' }}>
                  <UnstyledButton onClick={() => toggleSort(c.key)} fz="sm" fw={600}>
                    {c.label}
                    {sort.key === c.key ? (sort.desc ? ' ↓' : ' ↑') : ''}
                  </UnstyledButton>
                  {c.tip && <InfoTip text={c.tip} />}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((f) => {
              const score = scores.get(f.path);
              const step = riskStep(score.risk_score, palette);
              return (
                <Table.Tr
                  key={f.path}
                  onClick={() => onSelect(f.path, true)}
                  bg={f.path === selectedPath ? 'var(--mantine-color-blue-light)' : undefined}
                  style={{ cursor: 'pointer', fontVariantNumeric: 'tabular-nums' }}
                >
                  <Table.Td>{score.risk_rank}</Table.Td>
                  <Table.Td style={{ wordBreak: 'break-all' }}>{f.path}</Table.Td>
                  <Table.Td ta="right">
                    <Group gap={6} justify="flex-end" wrap="nowrap">
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: step.fill, border: `1px solid ${palette.swatchBorder}` }} />
                      {riskPoints(score.risk_score)}
                    </Group>
                  </Table.Td>
                  <Table.Td ta="right">{f[complexityField]}</Table.Td>
                  <Table.Td ta="right">{f.fan_in}</Table.Td>
                  <Table.Td ta="right">{f.fan_out}</Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {rows.length === 0 && <Text size="sm" c="dimmed">No files match the current filters.</Text>}
    </Stack>
  );
}
