<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Secure 8-Person Meeting</title>
  <style>
    :root { --lime: #a3e635; --dark: #0f172a; --panel: #1e293b; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background-color: var(--dark);
      color: var(--lime);
      height: 100vh;
      display: flex;
      overflow: hidden;
    }

    /* Passcode & Name Modal */
    #joinScreen {
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: var(--dark); display: flex; flex-direction: column; justify-content: center; align-items: center; z-index: 100;
    }
    #joinScreen h1 { font-size: 2.5rem; margin-bottom: 10px; }
    #joinScreen p { margin-bottom: 20px; color: #cbd5e1; text-align: center; max-width: 80%; }
    
    .input-group {
      display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px; width: 300px;
    }
    
    input[type="text"] {
      padding: 15px; font-size: 1.2rem; text-align: center;
      border: 2px solid var(--lime); background: transparent; color: var(--lime);
      border-radius: 8px; outline: none; width: 100%;
    }
    #passcodeInput { letter-spacing: 5px; font-size: 1.5rem; }
    #roomNameInput { font-size: 1rem; }

    button {
      background-color: var(--lime); color: var(--dark);
      border: none; padding: 12px 24px; font-size: 1.1rem; font-weight: bold;
      border-radius: 8px; cursor: pointer; transition: 0.2s; width: 300px;
    }
    button:hover { background-color: #84cc16; }
    button:disabled { background-color: #4d7c0f; cursor: not-allowed; color: #94a3b8; }

    /* Main App Layout */
    #appScreen { display: none; width: 100%; height: 100%; }
    .main-area { flex: 1; display: flex; flex-direction: column; height: 100%; padding: 15px; }

    .header-bar {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 15px; border-bottom: 2px solid var(--panel); margin-bottom: 15px;
    }
    .header-bar h2 { font-size: 1.2rem; color: #fff; }
    .header-bar h2 span { color: var(--lime); }
    #displayPasscode { font-size: 1.5rem; font-weight: bold; letter-spacing: 3px; background: var(--panel); padding: 5px 15px; border-radius: 8px; }

    .video-grid {
      flex: 1; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 15px; align-content: start; overflow-y: auto; padding-bottom: 20px;
    }

    .video-box {
      background-color: var(--panel); border: 2px solid var(--lime);
      border-radius: 12px; overflow: hidden; position: relative; aspect-ratio: 4/3;
    }
    .video-box video { width: 100%; height: 100%; object-fit: cover; background: #000; }
    .video-box span {
      position: absolute; bottom: 0; left: 0; width: 100%;
      background: rgba(15, 23, 42, 0.8); color: var(--lime);
      padding: 5px; font-size: 0.9rem; text-align: center; font-weight: bold;
    }

    .controls { display: flex; gap: 15px; justify-content: center; padding: 10px 0; }
    .controls button { flex: 1; max-width: 200px; }
    .btn-off { background-color: #7f1d1d !important; color: #fff; border: 1px solid #ef4444; }

    /* Sidebar (Chat) */
    .sidebar { width: 320px; background: var(--panel); border-left: 2px solid var(--lime); display: flex; flex-direction: column; height: 100%; }
    .sidebar-header { padding: 15px; background: var(--dark); border-bottom: 1px solid var(--lime); font-weight: bold; }
    #chatMessages { flex: 1; padding: 15px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
    .msg { background: var(--dark); padding: 8px 12px; border-radius: 8px; font-size: 0.9rem; color: #cbd5e1; word-wrap: break-word; }
    .msg .sender { color: var(--lime); font-size: 0.75rem; font-weight: bold; display: block; margin-bottom: 3px; }
    .msg a { color: #38bdf8; text-decoration: none; word-break: break-all; }
    .chat-input-area { padding: 15px; border-top: 1px solid var(--lime); display: flex; flex-direction: column; gap: 10px; }
    .chat-row { display: flex; gap: 10px; }
    .chat-row input[type="text"] { flex: 1; padding: 10px; font-size: 1rem; border-radius: 8px; background: var(--dark); color: #fff; border: 1px solid #475569; margin: 0; letter-spacing: normal; text-align: left; }
    .file-btn { display: flex; align-items: center; justify-content: center; gap: 5px; font-size: 0.9rem; padding: 8px; }
  </style>
</head>
<body>

  <div id="joinScreen">
    <h1>Secure Meeting</h1>
    <p id="joinStatus">Enter a Room Name and 4-digit passcode.<br><i>(Leave blank to create a new room)</i></p>
    
    <div class="input-group">
      <input type="text" id="roomNameInput" placeholder="Room Name (e.g. Personal Server)" autocomplete="off" />
      <input type="text" id="passcodeInput" maxlength="4" placeholder="Passcode (****)" autocomplete="off" />
    </div>
    
    <button id="joinBtn">Join Meeting</button>
  </div>

  <div id="appScreen">
    <div class="main-area">
      <div class="header-bar">
        <h2>Room: <span id="roomNameDisplay">Personal Server</span></h2>
        <div id="displayPasscode">----</div>
      </div>
      <div class="video-grid" id="videoGrid"></div>
      <div class="controls">
        <button id="muteBtn" disabled>🎤 Mute</button>
        <button id="videoBtn" disabled>📷 Video Off</button>
        <button id="leaveBtn" style="background: #ef4444; color: white;">⏹ Leave</button>
      </div>
    </div>

    <div class="sidebar">
      <div class="sidebar-header">Group Chat</div>
      <div id="chatMessages"></div>
      <div class="chat-input-area">
        <div class="chat-row">
          <input type="text" id="chatInput" placeholder="Type a message..." />
          <button id="sendBtn">Send</button>
        </div>
        <button id="fileBtn" class="file-btn">📎 Share File</button>
        <input type="file" id="fileInput" style="display: none;" />
      </div>
    </div>
  </div>

  <script>
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const roomName = new URLSearchParams(window.location.search).get('room') || 'main';
    
    let ws;
    const peers = {}; 
    let localStream;
    let myId = null;
    const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

    const joinScreen = document.getElementById('joinScreen');
    const appScreen = document.getElementById('appScreen');
    const passcodeInput = document.getElementById('passcodeInput');
    const roomNameInput = document.getElementById('roomNameInput');
    const roomNameDisplay = document.getElementById('roomNameDisplay');
    const joinBtn = document.getElementById('joinBtn');
    const joinStatus = document.getElementById('joinStatus');
    const videoGrid = document.getElementById('videoGrid');
    const passcodeDisplay = document.getElementById('displayPasscode');
    const muteBtn = document.getElementById('muteBtn');
    const videoBtn = document.getElementById('videoBtn');
    const leaveBtn = document.getElementById('leaveBtn');
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const chatMessages = document.getElementById('chatMessages');
    const fileBtn = document.getElementById('fileBtn');
    const fileInput = document.getElementById('fileInput');

    // --- 1. Join Logic ---
    joinBtn.onclick = async () => {
      joinBtn.disabled = true;
      joinStatus.innerText = "Connecting...";
      
      // Set custom room name
      const customName = roomNameInput.value.trim() || "Personal Server";
      roomNameDisplay.innerText = customName;

      try {
        localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch (err) {
        joinStatus.innerText = "Error: Please allow Camera/Mic permissions.";
        joinBtn.disabled = false;
        return;
      }

      ws = new WebSocket(`${protocol}//${window.location.host}/?room=${roomName}`);
      
      ws.onopen = () => ws.send(JSON.stringify({ type: 'join', passcode: passcodeInput.value.trim() }));

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === 'error') {
          joinStatus.innerText = msg.message;
          joinBtn.disabled = false;
          return;
        }

        if (msg.type === 'joined') {
          myId = msg.id;
          joinScreen.style.display = 'none';
          appScreen.style.display = 'flex';
          passcodeDisplay.innerText = `Code: ${msg.passcode}`;
          createVideoBox(myId, 'You', localStream, true);
          muteBtn.disabled = false; videoBtn.disabled = false;
          msg.peers.forEach(peerId => createPeerConnection(peerId, true));
          addChatMessage("System", "You joined the meeting.");
        }

        // --- WebRTC Signaling ---
        if (msg.type === 'peer_joined') addChatMessage("System", `User ${msg.id} joined.`);
        else if (msg.type === 'offer') {
          const pc = createPeerConnection(msg.from, false);
          await pc.setRemoteDescription(new RTCSessionDescription(msg));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(JSON.stringify({ type: 'answer', target: msg.from, sdp: answer.sdp }));
        } 
        else if (msg.type === 'answer') await peers[msg.from].setRemoteDescription(new RTCSessionDescription(msg));
        else if (msg.type === 'candidate' && peers[msg.from]) await peers[msg.from].addIceCandidate(new RTCIceCandidate(msg.candidate));
        
        // --- Handle Disconnects cleanly ---
        else if (msg.type === 'peer_left') {
           cleanUpPeer(msg.id);
           addChatMessage("System", `User ${msg.id} left.`);
        }
        // --- Chat & Files ---
        else if (msg.type === 'chat') addChatMessage(msg.from, msg.text);
        else if (msg.type === 'file') addChatFile(msg.from, msg.name, msg.data);
      };
    };

    // --- 2. WebRTC Engine ---
    function createPeerConnection(peerId, isCaller) {
      if (peers[peerId]) return peers[peerId];
      const pc = new RTCPeerConnection(config);
      peers[peerId] = pc;

      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

      pc.ontrack = (event) => {
        if (!document.getElementById(`box-${peerId}`)) {
          createVideoBox(peerId, `User ${peerId}`, event.streams[0], false);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) ws.send(JSON.stringify({ type: 'candidate', target: peerId, candidate: event.candidate }));
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
          cleanUpPeer(peerId);
        }
      };

      if (isCaller) {
        pc.onnegotiationneeded = async () => {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          ws.send(JSON.stringify({ type: 'offer', target: peerId, sdp: offer.sdp }));
        };
      }
      return pc;
    }

    function cleanUpPeer(peerId) {
      if (peers[peerId]) {
        peers[peerId].close();
        delete peers[peerId];
      }
      const box = document.getElementById(`box-${peerId}`);
      if (box) box.remove();
    }

    // --- 3. UI Helpers ---
    function createVideoBox(id, label, stream, isLocal) {
      const box = document.createElement('div');
      box.className = 'video-box';
      box.id = `box-${id}`;
      const video = document.createElement('video');
      video.autoplay = true; video.playsInline = true;
      if (isLocal) video.muted = true;
      video.srcObject = stream;
      const span = document.createElement('span');
      span.innerText = label;
      box.appendChild(video); box.appendChild(span);
      videoGrid.appendChild(box);
    }

    // --- 4. Chat & Files ---
    sendBtn.onclick = () => {
      const text = chatInput.value.trim();
      if (text) {
        ws.send(JSON.stringify({ type: 'chat', text }));
        addChatMessage("You", text);
        chatInput.value = "";
      }
    };
    chatInput.addEventListener("keypress", (e) => { if (e.key === "Enter") sendBtn.click(); });

    function addChatMessage(sender, text) {
      const div = document.createElement('div');
      div.className = 'msg';
      div.innerHTML = `<span class="sender">${sender}</span> ${text}`;
      chatMessages.appendChild(div);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    fileBtn.onclick = () => fileInput.click();
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) return alert("File too large. Max 2MB.");
      const reader = new FileReader();
      reader.onload = (ev) => {
        const base64Data = ev.target.result;
        ws.send(JSON.stringify({ type: 'file', name: file.name, data: base64Data }));
        addChatFile("You", file.name, base64Data);
      };
      reader.readAsDataURL(file);
      fileInput.value = '';
    };

    function addChatFile(sender, fileName, fileData) {
      const div = document.createElement('div');
      div.className = 'msg';
      div.innerHTML = `<span class="sender">${sender}</span> 📎 <a href="${fileData}" download="${fileName}">${fileName}</a>`;
      chatMessages.appendChild(div);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // --- 5. Controls & Leaving ---
    let isMuted = false;
    muteBtn.onclick = () => {
      isMuted = !isMuted;
      localStream.getAudioTracks()[0].enabled = !isMuted;
      muteBtn.innerText = isMuted ? "🔇 Unmute" : "🎤 Mute";
      muteBtn.classList.toggle('btn-off', isMuted);
    };

    let isCamOff = false;
    videoBtn.onclick = () => {
      isCamOff = !isCamOff;
      localStream.getVideoTracks()[0].enabled = !isCamOff;
      videoBtn.innerText = isCamOff ? "📷 Video On" : "📷 Video Off";
      videoBtn.classList.toggle('btn-off', isCamOff);
    };

    function leaveMeeting() {
      if (localStream) localStream.getTracks().forEach(t => t.stop());
      Object.values(peers).forEach(pc => pc.close());
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    }

    leaveBtn.onclick = () => {
      leaveMeeting();
      window.location.reload(); 
    };

    window.addEventListener('beforeunload', leaveMeeting);
  </script>
</body>
</html>
