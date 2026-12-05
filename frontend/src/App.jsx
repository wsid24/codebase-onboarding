// The page frame (header) and simple page switching with the URL hash:
//   #/                     home: enter a repository link, see recent analyses
//   #/analysis/<id>        dashboard of one saved analysis
// Using the hash keeps the dashboard open on refresh and makes the back button work.
import { useCallback, useEffect, useState } from 'react';
import { Anchor, AppShell, Badge, Container, Group, Text, Tooltip } from '@mantine/core';
import { getHealth } from './api';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';

function readRoute() {
  const match = window.location.hash.match(/^#\/analysis\/([^/?#]+)/);
  return match ? { page: 'dashboard', id: decodeURIComponent(match[1]) } : { page: 'home' };
}

const SERVICE_BADGE = {
  ok: { color: 'green', label: 'running' },
  down: { color: 'red', label: 'not running' },
  unknown: { color: 'gray', label: 'unknown' },
};

function ServiceStatus({ health }) {
  const services = [
    { key: 'backend', name: 'Server', tech: 'Node.js + Express' },
    { key: 'analyzer', name: 'Analyzer', tech: 'Python + FastAPI' },
  ];
  return (
    <Group gap="xs">
      {services.map((s) => {
        const badge = SERVICE_BADGE[health?.[s.key]] ?? SERVICE_BADGE.unknown;
        return (
          <Tooltip key={s.key} label={`${s.tech}: ${badge.label}`}>
            <Badge variant="dot" color={badge.color} size="md" tt="none" fw={500}>
              {s.name}
            </Badge>
          </Tooltip>
        );
      })}
    </Group>
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [health, setHealth] = useState(null);
  const [notice, setNotice] = useState(null); // e.g. "GitHub could not be reached ..."

  useEffect(() => {
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const check = () => getHealth().then(setHealth);
    check();
    const timer = setInterval(check, 20_000);
    return () => clearInterval(timer);
  }, []);

  const openAnalysis = useCallback((id, message = null) => {
    setNotice(message);
    window.location.hash = `#/analysis/${encodeURIComponent(id)}`;
  }, []);

  return (
    <AppShell header={{ height: 56 }} padding={0}>
      <AppShell.Header>
        <Container size="xl" h="100%">
          <Group h="100%" justify="space-between">
            <Anchor href="#/" underline="never" c="dark">
              <Text fw={600} size="lg">Codebase Onboarding Platform</Text>
            </Anchor>
            <ServiceStatus health={health} />
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main bg="gray.0">
        {route.page === 'dashboard' ? (
          <DashboardPage key={route.id} id={route.id} notice={notice} onDismissNotice={() => setNotice(null)} />
        ) : (
          <HomePage onOpen={openAnalysis} />
        )}
      </AppShell.Main>
    </AppShell>
  );
}
