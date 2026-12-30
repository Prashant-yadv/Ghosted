// Relays encrypted messages. Nothing is stored or logged.
const { WebSocketServer, WebSocket } = require('ws');

module.exports = function attachRelay(server) {
  const rooms = new Map(); // roomId -> Set of sockets, memory only
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });

  function send(room, data, except) {
    for (const s of room) {
      if (s !== except && s.readyState === WebSocket.OPEN) s.send(JSON.stringify(data));
    }
  }

  wss.on('connection', (ws) => {
    let id = null;
    let last = 0;
    ws.alive = true;
    ws.on('pong', () => (ws.alive = true));
    ws.on('error', () => ws.terminate());

    ws.on('message', (raw) => {
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m) return;
      if (!id && m.type === 'join' && /^[a-f0-9]{64}$/.test(m.room)) {
        id = m.room;
        if (!rooms.has(id)) rooms.set(id, new Set());
        rooms.get(id).add(ws);
        send(rooms.get(id), { type: 'count', n: rooms.get(id).size });
      } else if (id && m.type === 'msg' && typeof m.iv === 'string' && typeof m.data === 'string') {
        if (Date.now() - last < 250) return; // flood limit
        last = Date.now();
        send(rooms.get(id), { type: 'msg', iv: m.iv, data: m.data }, ws);
      }
    });

    ws.on('close', () => {
      const room = rooms.get(id);
      if (!room) return;
      room.delete(ws);
      if (room.size) send(room, { type: 'count', n: room.size });
      else rooms.delete(id);
    });
  });

  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 30000);

  return wss;
};
