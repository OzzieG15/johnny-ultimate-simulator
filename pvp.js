export function createPvpManager(onStatus, onMatched) {
  let ws = null, pingTimer = null, helloTimer = null, role = null, roomCode = '', connected = false, localSquad = [], remoteSquad = null, localReady = false, matched = false;
  const brokers = [
    ['wss:/', 'broker.emqx.io:8084', 'mqtt'].join('/'),
    ['wss:/', 'broker.' + 'hivemq.com:8884', 'mqtt'].join('/')
  ];
  const encStr = (s) => {
    const b = new TextEncoder().encode(s);
    return [b.length >> 8, b.length & 255, ...b];
  };
  const remLen = (n) => {
    const out = [];
    do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0);
    return out;
  };
  function mqttConnectPkt(clientId) {
    const body = [...encStr('MQTT'), 4, 2, 0, 30, ...encStr(clientId)];
    return new Uint8Array([0x10, ...remLen(body.length), ...body]);
  }
  function mqttSubPkt(topic) {
    const body = [0, 1, ...encStr(topic), 0];
    return new Uint8Array([0x82, ...remLen(body.length), ...body]);
  }
  function mqttPubPkt(topic, text) {
    const tBytes = encStr(topic), mBytes = new TextEncoder().encode(text);
    const body = [...tBytes, ...mBytes];
    return new Uint8Array([0x30, ...remLen(body.length), ...body]);
  }
  function sendMsg(payload) {
    if (!ws || ws.readyState !== 1 || !roomCode) return;
    ws.send(mqttPubPkt('johnny-pvp/' + roomCode, JSON.stringify({ ...payload, from: role, ts: Date.now() })));
  }
  function handleMsg(msg) {
    if (!msg || !msg.type || msg.from === role) return;
    if (msg.type === 'hello') {
      if (helloTimer) { clearInterval(helloTimer); helloTimer = null; }
      if (!connected) {
        connected = true;
        sendMsg({ type: 'hello' });
        onStatus(role === 'blue' ? '✅ Player 2 Connected! Build Blue & tap FIGHT!' : `✅ Connected to Room ${roomCode}! Build Red & tap FIGHT!`);
        if (localReady) sendMsg({ type: 'ready', squad: localSquad });
      }
    } else if (msg.type === 'ready') {
      if (helloTimer) { clearInterval(helloTimer); helloTimer = null; }
      connected = true;
      remoteSquad = msg.squad || [];
      if (localReady && !matched) { matched = true; onMatched(role, localSquad, remoteSquad); }
      else if (!localReady) onStatus('⚔️ Opponent is READY! Finish placing & tap FIGHT!');
    } else if (msg.type === 'rematch') {
      localReady = false; remoteSquad = null; matched = false;
      onStatus('🔄 Rematch! Place your squad & tap FIGHT!');
    }
  }
  function openSocket(code, bIdx = 0) {
    if (ws) { try { ws.close(); } catch (_) {} ws = null; }
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (helloTimer) { clearInterval(helloTimer); helloTimer = null; }
    const sock = new WebSocket(brokers[bIdx % brokers.length], 'mqtt');
    sock.binaryType = 'arraybuffer';
    ws = sock;
    let opened = false;
    sock.onopen = () => {
      opened = true;
      const cid = 'jsim-' + role + '-' + Math.random().toString(36).slice(2, 8);
      sock.send(mqttConnectPkt(cid));
      sock.send(mqttSubPkt('johnny-pvp/' + code));
      pingTimer = setInterval(() => { if (sock.readyState === 1) sock.send(new Uint8Array([0xc0, 0x00])); }, 20000);
      if (role === 'blue') onStatus(`📡 Room Code: ${code} (Tell Player 2 to Join!)`);
      else {
        setTimeout(() => sendMsg({ type: 'hello' }), 150);
        helloTimer = setInterval(() => { if (!connected) sendMsg({ type: 'hello' }); }, 1500);
      }
    };
    sock.onmessage = (ev) => {
      const buf = new Uint8Array(ev.data);
      if ((buf[0] & 0xf0) !== 0x30) return;
      let idx = 1, mult = 1, len = 0;
      while (idx < buf.length) { const b = buf[idx++]; len += (b & 127) * mult; if ((b & 128) === 0) break; mult *= 128; }
      const tLen = (buf[idx] << 8) | buf[idx + 1];
      const payloadBytes = buf.slice(idx + 2 + tLen, idx + len);
      try { handleMsg(JSON.parse(new TextDecoder().decode(payloadBytes))); } catch (_) {}
    };
    sock.onerror = () => {
      if (!opened && bIdx + 1 < brokers.length) openSocket(code, bIdx + 1);
      else if (!connected) onStatus('⚠️ PvP server unreachable—check Wi-Fi!');
    };
  }
  async function hostRoom() {
    close(); role = 'blue';
    roomCode = String(Math.floor(1000 + Math.random() * 9000));
    onStatus(`⏳ Opening Room ${roomCode}...`);
    openSocket(roomCode, 0);
    return roomCode;
  }
  async function joinRoom(code) {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) { onStatus('⚠️ Enter the 4-digit Room Code!'); return false; }
    close(); role = 'red'; roomCode = clean;
    onStatus(`⏳ Joining Room ${clean}...`);
    openSocket(clean, 0);
    return true;
  }
  function setReady(squad) {
    localSquad = squad; localReady = true;
    sendMsg({ type: 'ready', squad: localSquad });
    if (remoteSquad && !matched) { matched = true; onMatched(role, localSquad, remoteSquad); }
    else onStatus(connected ? '⏳ Ready! Waiting for opponent to tap FIGHT...' : `⏳ Ready! Waiting for Player 2 to join Room ${roomCode}...`);
  }
  function resetRound(notify = false) {
    localReady = false; remoteSquad = null; localSquad = []; matched = false;
    if (notify) sendMsg({ type: 'rematch' });
  }
  function close() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (helloTimer) { clearInterval(helloTimer); helloTimer = null; }
    if (ws) { try { ws.close(); } catch (_) {} ws = null; }
    connected = false; localReady = false; remoteSquad = null; localSquad = []; matched = false; role = null;
  }
  return { host: hostRoom, hostRoom, joinRoom, setReady, resetRound, close, getRole: () => role, getCode: () => roomCode };
}
