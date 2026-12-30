// Runs the chat relay on Netlify. The page itself is served from public/.
import { createServer } from 'node:http';
import { onShutdown } from '@netlify/server';
import attachRelay from '../../relay.js';

const server = createServer((req, res) => {
  res.writeHead(426, { 'Content-Type': 'text/plain' });
  res.end('Connect with a WebSocket client');
});
const wss = attachRelay(server);

// 1012 = service restart; the page reconnects by itself.
onShutdown(() => {
  for (const ws of wss.clients) ws.close(1012, 'Server restarting');
});

export default server;

// Rooms live in memory, so everyone must be on the same instance.
export const config = { path: '/ws', scale: { max: 1 } };
