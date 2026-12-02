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

const wss = new WebSocketServer({ server, maxPayload: 10 * 1024 * 1024 }); // 10MB limit
const rooms = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const roomName = (url.searchParams.get('room') || 'main').slice(0, 64);
  
  ws.id = Math.random().toString(36).slice(2, 6);
  ws.isAlive = true;
  ws.isAuthenticated = false;

  // HEARTBEAT: Ping the client every 5 seconds to check if they are still there
  ws.on('pong', () => { ws.isAlive = true; });

  if (!rooms.has(roomName)) {
    rooms.set(roomName, {
      members: new Map(),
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
        if (room.members.size >= 10) {
          ws.send(JSON.stringify({ type: 'error', message: 'Room is full (Max 10 people).' }));
          return ws.close();
        }

        // THE FIX: If room is empty, they are the host. They don't need a passcode.
        const isFirstUser = (room.members.size === 0);
        
        if (isFirstUser) {
          // Reset passcode for the new meeting
          room.passcode = Math.floor(1000 + Math.random() * 9000).toString();
          room.hostId = ws.id;
        } else if (msg.passcode !== room.passcode) {
          // If room is NOT empty, they MUST provide the correct passcode
          ws.send(JSON.stringify({ type: 'error', message: 'Incorrect Passcode.' }));
          return;
        }

        // If we reach here, authentication is successful
        ws.isAuthenticated = true;
        ws.userName = msg.name || "Guest " + ws.id;
        room.members.set(ws.id, ws);

        const peers = Array.from(room.members.values())
          .filter(c => c.id !== ws.id)
          .map(c => ({ id: c.id, name: c.userName }));

        ws.send(JSON.stringify({ 
          type: 'joined', 
          id: ws.id, 
          passcode: room.passcode, 
          isHost: ws.id === room.hostId, 
          peers: peers 
        }));

        room.members.forEach(client => {
          if (client.id !== ws.id && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type: 'peer_joined', id: ws.id, name: ws.userName }));
          }
        });
        return;
      }

      if (!ws.isAuthenticated) return;

      // 2. WebRTC Signaling
      msg.from = ws.id;
      if (msg.target) {
        const targetClient = room.members.get(msg.target);
        if (targetClient && targetClient.readyState === WebSocket.OPEN) {
          targetClient.send(JSON.stringify(msg));
        }
      } 
      // 3. Chat & Files
      else if (msg.type === 'chat' || msg.type === 'file') {
        room.members.forEach(client => {
          if (client.id !== ws.id && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(msg));
          }
        });
      }
    } catch (e) { console.error("Error:", e); }
  });

  // 4. Disconnect Logic
  ws.on('close', () => {
    if (ws.isAuthenticated && room.members.has(ws.id)) {
      room.members.delete(ws.id);
      
      if (room.hostId === ws.id && room.members.size > 0) {
        room.hostId = Array.from(room.members.keys())[0];
      }

      room.members.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: 'peer_left', id: ws.id }));
        }
      });

      if (room.members.size === 0) {
        rooms.delete(roomName);
      }
    }
  });
});

// Heartbeat interval to kill "ghost" connections every 5 seconds
const interval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 5000);

wss.on('close', () => clearInterval(interval));

server.listen(PORT, '0.0.0.0', () => console.log(`Live on ${PORT}`));
