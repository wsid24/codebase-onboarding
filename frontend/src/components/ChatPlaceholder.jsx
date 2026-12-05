// Placeholder for Phase 2: graph-aware question answering (report FR7).
import { Badge, Button, Card, Group, Stack, Text, TextInput } from '@mantine/core';

export default function ChatPlaceholder() {
  return (
    <Card withBorder padding="lg">
      <Stack gap="sm">
        <Group gap="xs">
          <Text fw={600}>Ask about this codebase</Text>
          <Badge variant="light" color="gray" tt="none">Coming in Phase 2</Badge>
        </Group>
        <Text size="sm" c="dimmed">
          Next phase: ask questions in plain English and get answers based on this repository’s own code and its
          dependency graph (graph-aware retrieval + a language model, report §5.1.6).
        </Text>
        <Group gap="sm" wrap="nowrap">
          <TextInput placeholder="e.g. Where is authentication handled?" disabled style={{ flex: 1 }} aria-label="Question (coming in Phase 2)" />
          <Button disabled>Ask</Button>
        </Group>
      </Stack>
    </Card>
  );
}
