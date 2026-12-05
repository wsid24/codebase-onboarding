// Entry point: starts the Node.js API server.
import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.port, () => {
  console.log(`Backend (Node.js) running on http://localhost:${config.port}`);
  console.log(`Expecting the Python analyzer at ${config.analyzerUrl}`);
});
