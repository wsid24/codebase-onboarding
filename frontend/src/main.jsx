import '@mantine/core/styles.css';
import '@mantine/charts/styles.css';
import '@xyflow/react/dist/style.css';
import './global.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { Card, MantineProvider, createTheme } from '@mantine/core';
import App from './App.jsx';

// The website's look: indigo brand colour, soft cards, system font.
// Light mode by default; dark mode via the header button.
// (Data colours, such as the risk scale, are separate: see lib/theme.js.)
const theme = createTheme({
  primaryColor: 'indigo',
  primaryShade: { light: 6, dark: 5 },
  defaultGradient: { from: 'indigo.7', to: 'blue.5', deg: 120 },
  defaultRadius: 'md',
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  headings: { fontWeight: '700' },
  components: {
    Card: Card.extend({ defaultProps: { radius: 'lg', shadow: 'sm', withBorder: true } }),
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <App />
    </MantineProvider>
  </React.StrictMode>,
);
