// server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = 3000;

// ---------------------------------------------------------------
// 1. Plain HTTP server — its only job is to hand out index.html
// ---------------------------------------------------------------
const server = http.createServer((req, res) => {
  // req.url includes the query string, e.g. "/?room=test"
  const pathname = new URL(req.url, 'http://' + (req.headers.host || 'localhost')).pathname;

if (pathname === '/camera.html') {
  fs.readFile(path.join(__dirname, 'camera.html'), (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Could not read camera.html');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
  return;
}
  if (pathname === '/' || pathname === '/index.html') {
    fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Could not read index.html — is it in the same folder as server.js?');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

// ---------------------------------------------------------------
// 2. WebSocket server attached to the SAME http server / port
// ---------------------------------------------------------------
const wss = new WebSocketServer({ server });

// room name -> Set of connected sockets in that room
const rooms = new Map();

wss.on('connection', (ws, req) => {
  // The browser connects to ws://host:3000/?room=kitchen
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const room = url.searchParams.get('room') || 'default';

  ws.room = room;
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(ws);

  console.log(`+ client joined "${room}" (now ${rooms.get(room).size} in room)`);

  // Friendly hello so the browser knows it really connected
  ws.send(JSON.stringify({ type: 'system', text: `Joined room "${room}"` }));

  // --- Every message is rebroadcast to the OTHER clients in the room ---
  ws.on('message', (data) => {
    const text = data.toString();
    console.log(`[${room}] << ${text}`);

    for (const client of rooms.get(room)) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(text);            // send exactly what we received
      }
    }
  });

  ws.on('close', () => {
    const set = rooms.get(room);
    if (set) {
      set.delete(ws);
      if (set.size === 0) rooms.delete(room);   // clean up empty rooms
    }
    console.log(`- client left "${room}"`);
  });

  ws.on('error', (err) => console.error('socket error:', err.message));
});

// ---------------------------------------------------------------
// 3. Start listening
// ---------------------------------------------------------------
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on 0.0.0.0:${PORT}`);
});
  console.log('');
  console.log(`  Server running.`);
  console.log(`  Open:  http://localhost:${PORT}/?room=test`);
  console.log(`  (Ctrl+C to stop)`);
  console.log('');
});
