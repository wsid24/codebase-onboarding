// Project-level facts: outside packages, circular dependencies, skipped files, and what was scanned.
import { Anchor, Badge, Group, Stack, Table, Text } from '@mantine/core';
import InfoTip, { EXPLAIN } from './InfoTip';
import { formatNumber } from '../lib/format';

function Section({ title, children }) {
  return (
    <Stack gap={6}>
      <Text size="sm" fw={600}>{title}</Text>
      {children}
    </Stack>
  );
}

export default function ProjectInfo({ analysis, onSelect }) {
  const { ingestion, stats, cycles, external_deps: deps, skipped_files: skipped, timings } = analysis;
  const otherTypes = Object.entries(ingestion.other_extensions ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <Stack gap="lg" py="sm">
      <Section title="What was scanned">
        <Table fz="sm" verticalSpacing={4} withRowBorders={false}>
          <Table.Tbody>
            <Table.Tr><Table.Td>Files in the repository (after removing folders like node_modules)</Table.Td><Table.Td ta="right">{formatNumber(ingestion.total_files)}</Table.Td></Table.Tr>
            <Table.Tr><Table.Td>Python files</Table.Td><Table.Td ta="right">{formatNumber(ingestion.by_language?.python)}</Table.Td></Table.Tr>
            <Table.Tr><Table.Td>JavaScript files</Table.Td><Table.Td ta="right">{formatNumber(ingestion.by_language?.javascript)}</Table.Td></Table.Tr>
            <Table.Tr><Table.Td>Test files found {analysis.options?.exclude_tests ? '(skipped)' : '(included)'}</Table.Td><Table.Td ta="right">{formatNumber(ingestion.test_files)}</Table.Td></Table.Tr>
            <Table.Tr><Table.Td>Imports matched to a project file</Table.Td><Table.Td ta="right">{formatNumber(stats.internal_edges)} links</Table.Td></Table.Tr>
            <Table.Tr><Table.Td>Imports we could not match</Table.Td><Table.Td ta="right">{formatNumber(stats.unresolved_imports)}</Table.Td></Table.Tr>
            {timings && (
              <Table.Tr><Table.Td>Time: download + analysis</Table.Td><Table.Td ta="right">{(timings.clone_ms / 1000).toFixed(1)} s + {(timings.analysis_ms / 1000).toFixed(1)} s</Table.Td></Table.Tr>
            )}
          </Table.Tbody>
        </Table>
        {otherTypes.length > 0 && (
          <Text size="xs" c="dimmed">Other file types (not analysed): {otherTypes.map(([ext, n]) => `${ext} ${n}`).join(', ')}</Text>
        )}
      </Section>

      <Section title={<>Circular dependency groups ({cycles.length})<InfoTip text={EXPLAIN.cycles} /></>}>
        {cycles.length === 0 ? (
          <Text size="sm" c="dimmed">None found.</Text>
        ) : (
          cycles.map((group) => (
            <Stack key={group.join('|')} gap={2} p="xs" style={{ border: '1px solid var(--mantine-color-gray-3)', borderRadius: 6 }}>
              <Text size="xs" c="dimmed">{group.length} files import each other in a loop:</Text>
              {group.map((p) => (
                <Anchor key={p} component="button" type="button" size="sm" ta="left" onClick={() => onSelect(p, true)} style={{ wordBreak: 'break-all' }}>
                  {p}
                </Anchor>
              ))}
            </Stack>
          ))
        )}
      </Section>

      <Section title={`Outside packages (${deps.length})`}>
        {deps.length === 0 ? (
          <Text size="sm" c="dimmed">None.</Text>
        ) : (
          <Table.ScrollContainer minWidth={280} maxHeight={260}>
            <Table fz="sm" verticalSpacing={4} stickyHeader>
              <Table.Thead>
                <Table.Tr><Table.Th>Package</Table.Th><Table.Th>Kind</Table.Th><Table.Th ta="right">Used in files</Table.Th></Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {deps.map((d) => (
                  <Table.Tr key={`${d.kind}:${d.name}`}>
                    <Table.Td>{d.name}</Table.Td>
                    <Table.Td><Badge size="sm" variant="light" color="gray" tt="none">{d.kind}</Badge></Table.Td>
                    <Table.Td ta="right">{d.files}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Section>

      <Section title={`Files that could not be read (${skipped.length})`}>
        {skipped.length === 0 ? (
          <Text size="sm" c="dimmed">None: every code file was analysed.</Text>
        ) : (
          skipped.map((s) => (
            <Group key={s.path} gap="xs" wrap="nowrap" align="flex-start">
              <Text size="sm" ff="monospace" style={{ wordBreak: 'break-all' }}>{s.path}</Text>
              <Text size="sm" c="dimmed">{s.reason}</Text>
            </Group>
          ))
        )}
      </Section>
    </Stack>
  );
}
