const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const abs = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  fs.readFile(abs, (err, data) => {
    if (err) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': path.extname(abs) === '.html' ? 'text/html' : 'text/javascript' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
const rooms = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const room = (url.searchParams.get('room') || 'video').slice(0, 64);
  ws.room = room;
  ws.id = Math.random().toString(36).slice(2, 8);

  if (!rooms.has(room)) rooms.set(room, new Set());
  const members = rooms.get(room);
  
  // Limit to 2 people
  if (members.size >= 2) {
    ws.send(JSON.stringify({ type: 'error', message: 'Room is full (Max 2 people).' }));
    ws.close();
    return;
  }

  members.add(ws);

  members.forEach(client => {
    if (client !== ws) client.send(JSON.stringify({ type: 'peer_joined', id: ws.id }));
  });

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      members.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) client.send(data, { binary: true });
      });
      return;
    }
    try {
      const msg = JSON.parse(data.toString());
      msg.from = ws.id;
      members.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) client.send(JSON.stringify(msg));
      });
    } catch (e) {}
  });

  ws.on('close', () => {
    members.delete(ws);
    members.forEach(client => client.send(JSON.stringify({ type: 'peer_left' })));
    if (members.size === 0) rooms.delete(room);
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Live on ${PORT}`));
