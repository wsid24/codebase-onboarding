// Everything about one file: its risk and why, its functions, and what it uses / what uses it.
import { Anchor, Badge, Button, Group, Progress, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import InfoTip, { EXPLAIN } from './InfoTip';
import { RISK_STEPS, USED_BY_COLOR, USES_COLOR, githubUrl, riskPoints, riskStep } from '../lib/format';

function Section({ title, children }) {
  return (
    <Stack gap={6}>
      <Text size="sm" fw={600}>{title}</Text>
      {children}
    </Stack>
  );
}

function LineKey({ color }) {
  return <span style={{ display: 'inline-block', width: 14, height: 2, background: color, marginRight: 6, verticalAlign: 'middle' }} />;
}

function FileList({ paths, onSelect, color }) {
  if (paths.length === 0) return <Text size="sm" c="dimmed">None</Text>;
  return (
    <Stack gap={2}>
      {paths.map((p) => (
        <Group key={p} gap={0} wrap="nowrap">
          <LineKey color={color} />
          <Anchor component="button" type="button" size="sm" onClick={() => onSelect(p, true)} ta="left" style={{ wordBreak: 'break-all' }}>
            {p}
          </Anchor>
        </Group>
      ))}
    </Stack>
  );
}

export default function FileDetails({ file, analysis, score, weights, complexityMode, onSelect, totalFiles }) {
  if (!file) {
    const top = analysis.files[0];
    return (
      <Stack gap="sm" py="md">
        <Text size="sm" c="dimmed">Click a file on the map or in the risk ranking to see its details.</Text>
        {top && (
          <Button variant="light" size="xs" w="fit-content" onClick={() => onSelect(top.path, true)}>
            Show the highest-risk file
          </Button>
        )}
      </Stack>
    );
  }

  const { repo, edges } = analysis;
  const uses = edges.filter((e) => e.source === file.path).map((e) => e.target);
  const usedBy = edges.filter((e) => e.target === file.path).map((e) => e.source);
  const outside = file.imports.filter((i) => i.status === 'external');
  const outsideNames = [...new Map(outside.map((i) => [i.external, i.external_kind])).entries()];
  const unmatched = file.imports.filter((i) => i.status === 'unresolved');
  const functions = [...file.functions].sort((a, b) => b.complexity - a.complexity);
  const step = riskStep(score.risk_score);

  const metrics = [
    {
      key: 'complexity',
      label: 'Complexity',
      tip: `${EXPLAIN.complexity} ${complexityMode === 'max' ? EXPLAIN.complexityMax : EXPLAIN.complexitySum}`,
      value: complexityMode === 'max' ? `${file.complexity_max} (most complex function)` : `${file.complexity_sum} (all code added)`,
    },
    { key: 'fan_in', label: 'Used by (fan-in)', tip: EXPLAIN.fan_in, value: `${file.fan_in} files` },
    { key: 'fan_out', label: 'Uses (fan-out)', tip: EXPLAIN.fan_out, value: `${file.fan_out} files` },
    { key: 'betweenness', label: 'Betweenness', tip: EXPLAIN.betweenness, value: file.betweenness.toFixed(3) },
  ];

  return (
    <Stack gap="lg" py="sm">
      <Stack gap={4}>
        <Title order={4} style={{ wordBreak: 'break-all' }}>{file.path.split('/').pop()}</Title>
        <Text size="xs" c="dimmed" ff="monospace" style={{ wordBreak: 'break-all' }}>{file.path}</Text>
        <Group gap="xs">
          <Badge variant="light" color="gray" tt="none">{file.language === 'python' ? 'Python' : 'JavaScript'}</Badge>
          {file.is_test && <Badge variant="light" color="gray" tt="none">test file</Badge>}
          {file.partial_parse && (
            <Tooltip label="The file has syntax the parser did not fully understand; results may be incomplete.">
              <Badge variant="light" color="yellow" tt="none">partly parsed</Badge>
            </Tooltip>
          )}
          <Text size="sm" c="dimmed">{file.loc} lines · {file.num_functions} functions</Text>
          <Anchor href={githubUrl(repo, file.path)} target="_blank" rel="noreferrer" size="sm">Open on GitHub</Anchor>
        </Group>
      </Stack>

      <Section title={<>Risk score<InfoTip text={EXPLAIN.risk} /></>}>
        <Group gap="sm" align="center">
          <span style={{ width: 16, height: 16, borderRadius: 4, background: step.fill, border: '1px solid rgba(11,11,11,0.2)' }} />
          <Text fw={600} size="xl">{riskPoints(score.risk_score)}</Text>
          <Text c="dimmed" size="sm">/ 100 · rank {score.risk_rank} of {totalFiles}</Text>
        </Group>
        <Stack gap={10} mt={4}>
          {metrics.map((m) => {
            const normalized = score.normalized[m.key];
            const points = Math.round(weights[m.key] * normalized * 100);
            return (
              <div key={m.key}>
                <Group justify="space-between" gap="xs" mb={4}>
                  <Text size="sm">{m.label}<InfoTip text={m.tip} /></Text>
                  <Text size="sm" c="dimmed">{m.value} · adds {points}</Text>
                </Group>
                <Progress value={normalized * 100} color="blue.6" bg="blue.0" size="sm" aria-label={`${m.label}: ${Math.round(normalized * 100)} of 100`} />
              </div>
            );
          })}
          <Text size="xs" c="dimmed">
            Bars show each value compared with the rest of this repository (0 = lowest, full = highest).
            "Adds" is its share of the risk score with the current weights.
          </Text>
        </Stack>
      </Section>

      <Section title={`Functions (${functions.length})`}>
        {functions.length === 0 ? (
          <Text size="sm" c="dimmed">No functions: only top-level code.</Text>
        ) : (
          <Table.ScrollContainer minWidth={300} maxHeight={260}>
            <Table verticalSpacing={4} fz="sm" stickyHeader>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Function</Table.Th>
                  <Table.Th>Lines</Table.Th>
                  <Table.Th ta="right">Complexity</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {functions.map((fn) => (
                  <Table.Tr key={`${fn.qualname}:${fn.start_line}`}>
                    <Table.Td style={{ wordBreak: 'break-all' }}>{fn.qualname}</Table.Td>
                    <Table.Td>
                      <Anchor href={githubUrl(repo, file.path, fn.start_line, fn.end_line)} target="_blank" rel="noreferrer" size="sm">
                        {fn.start_line}-{fn.end_line}
                      </Anchor>
                    </Table.Td>
                    <Table.Td ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>{fn.complexity}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Section>

      <Section title={`Uses ${uses.length} project files`}>
        <FileList paths={uses} onSelect={onSelect} color={USES_COLOR} />
      </Section>
      <Section title={`Used by ${usedBy.length} project files`}>
        <FileList paths={usedBy} onSelect={onSelect} color={USED_BY_COLOR} />
      </Section>

      <Section title={`Outside packages (${outsideNames.length})`}>
        {outsideNames.length === 0 ? (
          <Text size="sm" c="dimmed">None</Text>
        ) : (
          <Group gap={6}>
            {outsideNames.map(([name, kind]) => (
              <Tooltip key={name} label={kind}>
                <Badge variant="default" tt="none" fw={500}>{name}</Badge>
              </Tooltip>
            ))}
          </Group>
        )}
      </Section>

      {unmatched.length > 0 && (
        <Section title={`Imports we could not match to a file (${unmatched.length})`}>
          <Stack gap={2}>
            {unmatched.map((i) => (
              <Text key={`${i.line}:${i.raw}`} size="xs" ff="monospace" c="dimmed">line {i.line}: {i.raw}</Text>
            ))}
          </Stack>
        </Section>
      )}

      <Text size="xs" c="dimmed">Risk colours: {RISK_STEPS.map((s) => `${s.min}-${s.max}`).join(', ')} (light to dark).</Text>
    </Stack>
  );
}
