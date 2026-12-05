// Placeholder for Phase 2: graph-aware question answering (report FR7).
import { Badge, Button, Card, Group, Stack, Text, TextInput, ThemeIcon } from '@mantine/core';
import { IconMessageChatbot, IconSparkles } from '@tabler/icons-react';

export default function ChatPlaceholder() {
  return (
    <Card padding="lg">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon size={36} radius="md" variant="light" color="indigo">
            <IconMessageChatbot size={20} stroke={1.7} />
          </ThemeIcon>
          <div>
            <Group gap="xs">
              <Text fw={600}>Ask about this codebase</Text>
              <Badge variant="light" color="gray" tt="none" leftSection={<IconSparkles size={12} />}>Coming in Phase 2</Badge>
            </Group>
            <Text size="sm" c="dimmed">
              Ask questions in plain English and get answers based on this repository’s own code and its dependency
              graph (graph-aware retrieval + a language model, report §5.1.6).
            </Text>
          </div>
        </Group>
        <Group gap="sm" wrap="nowrap">
          <TextInput placeholder="e.g. Where is authentication handled?" disabled style={{ flex: 1 }} aria-label="Question (coming in Phase 2)" />
          <Button disabled>Ask</Button>
        </Group>
      </Stack>
    </Card>
  );
}
