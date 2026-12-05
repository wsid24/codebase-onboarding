// The page frame (header) and simple page switching with the URL hash:
//   #/                     home: enter a repository link, see recent analyses
//   #/analysis/<id>        dashboard of one saved analysis
// Using the hash keeps the dashboard open on refresh and makes the back button work.
import { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon, Anchor, AppShell, Badge, Container, Group, Text, ThemeIcon, Tooltip,
  useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import { IconMoon, IconSun, IconTopologyStar3 } from '@tabler/icons-react';
import { getHealth } from './api';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';

function readRoute() {
  const match = window.location.hash.match(/^#\/analysis\/([^/?#]+)/);
  return match ? { page: 'dashboard', id: decodeURIComponent(match[1]) } : { page: 'home' };
}

// Status dot colours (green / red / grey), always shown together with a text label.
const SERVICE_STATE = {
  ok: { dot: '#2f9e44', label: 'running' },
  down: { dot: '#e03131', label: 'not running' },
  unknown: { dot: '#adb5bd', label: 'unknown' },
};

/** Two small status pills in the header: is each server running? */
function ServiceStatus({ health }) {
  const services = [
    { key: 'backend', name: 'Server', tech: 'Node.js + Express' },
    { key: 'analyzer', name: 'Analyzer', tech: 'Python + FastAPI' },
  ];
  return (
    <Group gap={6} visibleFrom="sm">
      {services.map((s) => {
        const state = SERVICE_STATE[health?.[s.key]] ?? SERVICE_STATE.unknown;
        return (
          <Tooltip key={s.key} label={`${s.tech}: ${state.label}`}>
            <Badge
              variant="white"
              size="lg"
              radius="xl"
              tt="none"
              fw={500}
              c="dark.6"
              leftSection={<span style={{ display: 'block', width: 8, height: 8, borderRadius: 4, background: state.dot }} />}
            >
              {s.name}
            </Badge>
          </Tooltip>
        );
      })}
    </Group>
  );
}

/** Switches between light and dark mode (the choice is remembered in the browser). */
function ColorSchemeToggle() {
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const next = scheme === 'dark' ? 'light' : 'dark';
  return (
    <Tooltip label={`Switch to ${next} mode`}>
      <ActionIcon variant="white" color="dark" size="lg" radius="xl" aria-label={`Switch to ${next} mode`} onClick={() => setColorScheme(next)}>
        {scheme === 'dark' ? <IconSun size={18} stroke={1.8} /> : <IconMoon size={18} stroke={1.8} />}
      </ActionIcon>
    </Tooltip>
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
    <AppShell header={{ height: 64 }} padding={0}>
      <AppShell.Header withBorder={false} style={{ background: 'var(--app-header-bg)', boxShadow: 'var(--mantine-shadow-sm)' }}>
        <Container fluid px="lg" maw={1640} h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Anchor href="#/" underline="never" c="white">
              <Group gap="sm" wrap="nowrap">
                <ThemeIcon size={38} radius="md" variant="white" color="indigo">
                  <IconTopologyStar3 size={22} stroke={1.8} />
                </ThemeIcon>
                <div>
                  <Text fw={700} size="lg" lh={1.15} c="white">Codebase Onboarding Platform</Text>
                  <Text size="xs" lh={1.2} c="rgba(255, 255, 255, 0.8)" visibleFrom="sm">
                    Dependency map · Complexity · Refactor priority
                  </Text>
                </div>
              </Group>
            </Anchor>
            <Group gap="sm" wrap="nowrap">
              <ServiceStatus health={health} />
              <ColorSchemeToggle />
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main bg="var(--app-page-bg)">
        {route.page === 'dashboard' ? (
          <DashboardPage key={route.id} id={route.id} notice={notice} onDismissNotice={() => setNotice(null)} />
        ) : (
          <HomePage onOpen={openAnalysis} />
        )}
      </AppShell.Main>
    </AppShell>
  );
}
