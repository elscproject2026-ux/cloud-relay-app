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

const wss = new WebSocketServer({ server, maxPayload: 10 * 1024 * 1024 }); // 10MB limit for files
const rooms = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const roomName = (url.searchParams.get('room') || 'main').slice(0, 64);
  
  ws.id = Math.random().toString(36).slice(2, 6);
  ws.room = roomName;
  ws.isAuthenticated = false;

  if (!rooms.has(roomName)) {
    rooms.set(roomName, {
      members: new Set(),
      passcode: Math.floor(1000 + Math.random() * 9000).toString(),
      hostId: null
    });
  }

  const room = rooms.get(roomName);

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message.toString());

      // 1. Join Logic
      if (msg.type === 'join') {
        if (room.members.size >= 8) {
          ws.send(JSON.stringify({ type: 'error', message: 'Room is full (Max 8 people).' }));
          return ws.close();
        }

        const isFirstUser = room.members.size === 0;
        if (isFirstUser || msg.passcode === room.passcode) {
          
          if (isFirstUser) room.hostId = ws.id;
          ws.isAuthenticated = true;
          room.members.add(ws);

          const peers = Array.from(room.members).filter(c => c !== ws).map(c => c.id);
          ws.send(JSON.stringify({ 
            type: 'joined', 
            id: ws.id, 
            passcode: room.passcode, 
            isHost: ws.id === room.hostId, 
            peers: peers 
          }));

          room.members.forEach(client => {
            if (client !== ws) client.send(JSON.stringify({ type: 'peer_joined', id: ws.id }));
          });
        } else {
          ws.send(JSON.stringify({ type: 'error', message: 'Incorrect Passcode.' }));
        }
        return;
      }

      if (!ws.isAuthenticated) return;

      // 2. WebRTC Signaling
      msg.from = ws.id;
      if (msg.target) {
        room.members.forEach(client => {
          if (client.id === msg.target && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(msg));
          }
        });
      } 
      // 3. Chat & Files
      else if (msg.type === 'chat' || msg.type === 'file') {
        room.members.forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(msg));
          }
        });
      }
    } catch (e) {}
  });

  // 4. Disconnect Logic
  ws.on('close', () => {
    if (ws.isAuthenticated) {
      room.members.delete(ws);
      
      if (room.hostId === ws.id && room.members.size > 0) {
        room.hostId = Array.from(room.members)[0].id;
      }

      room.members.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: 'peer_left', id: ws.id }));
        }
      });

      // If everyone left, destroy the room (forces new passcode next time)
      if (room.members.size === 0) {
        rooms.delete(roomName);
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Live on ${PORT}`));
