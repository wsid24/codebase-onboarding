import { useEffect, useState } from 'react';
import { AppShell, Badge, Button, Card, Container, Divider, Group, Stack, Text, Title } from '@mantine/core';
import { getHealth } from './api';

const SERVICES = [
  { key: 'backend', name: 'Main server', tech: 'Node.js + Express' },
  { key: 'analyzer', name: 'Analysis service', tech: 'Python + FastAPI' },
];

const STATUS_BADGE = {
  ok: { color: 'green', label: 'Running' },
  down: { color: 'red', label: 'Not reachable' },
  unknown: { color: 'gray', label: 'Unknown' },
};

function StatusRow({ service, status, loading }) {
  const badge = loading ? { color: 'gray', label: 'Checking' } : STATUS_BADGE[status] ?? STATUS_BADGE.unknown;
  return (
    <Group justify="space-between">
      <div>
        <Text fw={500}>{service.name}</Text>
        <Text size="sm" c="dimmed">{service.tech}</Text>
      </div>
      <Badge color={badge.color} variant="light" size="lg">{badge.label}</Badge>
    </Group>
  );
}

export default function App() {
  const [health, setHealth] = useState({});
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    setHealth(await getHealth());
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <AppShell header={{ height: 56 }} padding="md">
      <AppShell.Header>
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between">
            <Text fw={600} size="lg">Codebase Onboarding Platform</Text>
            <Text size="sm" c="dimmed">Preliminary build</Text>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main bg="gray.0">
        <Container size="sm" py="xl">
          <Stack gap="lg">
            <div>
              <Title order={2}>System status</Title>
              <Text c="dimmed" size="sm">Checks that every part of the platform is running.</Text>
            </div>

            <Card withBorder padding="lg">
              <Stack gap="md">
                {SERVICES.map((service, i) => (
                  <Stack key={service.key} gap="md">
                    {i > 0 && <Divider />}
                    <StatusRow service={service} status={health[service.key]} loading={loading} />
                  </Stack>
                ))}
              </Stack>
            </Card>

            <Group>
              <Button variant="default" onClick={refresh} loading={loading}>Check again</Button>
            </Group>
          </Stack>
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
