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
  
  // Limit: 1 ESP32 + 3 WebRTC Browsers = 4 connections
  if (members.size >= 4) {
    ws.send(JSON.stringify({ type: 'error', message: 'Room is full (Max 3 people + ESP32).' }));
    ws.close();
    return;
  }

  members.add(ws);
  console.log(`[+] Joined room ${room}. Total: ${members.size}`);

  // Tell everyone else that a new person joined
  members.forEach(client => {
    if (client !== ws) client.send(JSON.stringify({ type: 'peer_joined', id: ws.id }));
  });

  ws.on('message', (data, isBinary) => {
    // If ESP32 video frame, broadcast to everyone
    if (isBinary) {
      members.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(data, { binary: true });
        }
      });
      return;
    }

    // Handle WebRTC Signaling (Offer, Answer, ICE Candidate)
    try {
      const msg = JSON.parse(data.toString());
      msg.from = ws.id;
      
      // If the message has a specific target (for WebRTC routing)
      if (msg.target) {
        members.forEach(client => {
          if (client.id === msg.target && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(msg));
          }
        });
      } else {
        // Broadcast to others
        members.forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(msg));
          }
        });
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    members.delete(ws);
    console.log(`[-] Left room ${room}. Total: ${members.size}`);
    members.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'peer_left', id: ws.id }));
      }
    });
    if (members.size === 0) rooms.delete(room);
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Live on ${PORT}`));
