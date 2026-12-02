const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

// --- 1. HTTP Server (Serves index.html) ---
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const abs = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));

  if (!abs.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(abs, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const ext = path.extname(abs).toLowerCase();
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8'
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

// --- 2. WebSocket Server ---
const wss = new WebSocketServer({ server });
const rooms = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const room = (url.searchParams.get('room') || 'lobby').slice(0, 64);

  ws.room = room;
  ws.isAlive = true;

  if (!rooms.has(room)) rooms.set(room, new Set());
  const members = rooms.get(room);
  members.add(ws);

  console.log(`[+] Client joined room: ${room} (${members.size} total)`);

  // Handle incoming messages
  ws.on('message', (data, isBinary) => {
    // If it's binary (Video Frame from ESP32-CAM), broadcast directly to others
    if (isBinary) {
      for (const client of members) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(data, { binary: true });
        }
      }
      return;
    }

    // If it's text (JSON), parse and broadcast
    try {
      const msg = JSON.parse(data.toString());
      msg.from = "peer"; 
      msg.ts = Date.now();
      
      const msgString = JSON.stringify(msg);
      for (const client of members) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(msgString);
        }
      }
    } catch (e) {
      console.error("Invalid JSON received");
    }
  });

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('close', () => {
    members.delete(ws);
    if (members.size === 0) rooms.delete(room);
    console.log(`[-] Client left room: ${room} (${members.size} left)`);
  });
});

// --- 3. Heartbeat to keep connections alive ---
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

// --- 4. Start Server (Render Ready) ---
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on 0.0.0.0:${PORT}`);
  console.log(`Server running.`);
});
