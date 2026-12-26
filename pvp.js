export function createPvpManager(onStatus, onMatched) {
  let PeerCls = null, peer = null, conn = null, role = null, roomCode = '', localSquad = [], remoteSquad = null, localReady = false, retryTimer = null;
  function loadScript(url) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('No Peer'));
      s.onerror = () => rej(new Error('Script failed'));
      document.head.appendChild(s);
    });
  }
  async function ensurePeerLib() {
    if (PeerCls) return PeerCls;
    if (window.Peer) { PeerCls = window.Peer; return PeerCls; }
    const pkg = '/peerjs@1.5.4/dist/peerjs.min.js';
    try { PeerCls = await loadScript('https://' + 'unpkg.com' + pkg); }
    catch { PeerCls = await loadScript('https://' + 'cdn.jsdelivr.net/npm' + pkg); }
    return PeerCls;
  }
  const peerOpts = {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.' + 'google.com:19302' },
        { urls: 'stun:stun1.l.' + 'google.com:19302' },
        { urls: 'turn:' + 'openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:' + 'openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }
      ]
    }
  };
  function wireConn(c) {
    if (conn && conn !== c) { try { conn.close(); } catch {} }
    conn = c;
    c.on('open', () => {
      if (retryTimer) { clearInterval(retryTimer); retryTimer = null; }
      onStatus(role === 'blue' ? '✅ Player 2 Connected! Build Blue & tap Ready!' : `✅ Connected to Room ${roomCode}! Build Red & tap Ready!`);
      if (localReady) c.send({ type: 'ready', squad: localSquad });
    });
    c.on('data', (msg) => {
      if (msg && msg.type === 'ready') {
        remoteSquad = msg.squad || [];
        if (localReady) onMatched(role, localSquad, remoteSquad);
        else onStatus('⚔️ Opponent is READY! Finish placing & tap Ready!');
      } else if (msg && msg.type === 'rematch') {
        localReady = false; remoteSquad = null;
        onStatus('🔄 Rematch! Place your squad & tap Ready!');
      }
    });
    c.on('close', () => { conn = null; onStatus('⚠️ Opponent disconnected. Tap Host or Join.'); });
  }
  async function hostRoom() {
    try {
      close(); role = 'blue';
      roomCode = String(Math.floor(1000 + Math.random() * 9000));
      onStatus(`⏳ Creating Room ${roomCode}...`);
      const Peer = await ensurePeerLib();
      peer = new Peer('johnny-pvp-' + roomCode, peerOpts);
      peer.on('open', () => onStatus(`📡 Room Code: ${roomCode} (Tell Player 2 to Join!)`));
      peer.on('connection', (c) => wireConn(c));
      peer.on('error', (err) => onStatus(`⚠️ ${err?.type === 'unavailable-id' ? 'Room busy—tap Host again!' : 'Connection error—tap Host again!'}`));
      return roomCode;
    } catch (e) { onStatus('⚠️ Could not load PvP network. Check internet!'); return ''; }
  }
  async function joinRoom(code) {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) { onStatus('⚠️ Enter the 4-digit Room Code!'); return false; }
    try {
      close(); role = 'red'; roomCode = clean;
      onStatus(`⏳ Joining Room ${clean}...`);
      const Peer = await ensurePeerLib();
      peer = new Peer(peerOpts);
      const dial = () => {
        if (!peer || peer.destroyed || (conn && conn.open)) return;
        wireConn(peer.connect('johnny-pvp-' + clean, { reliable: true }));
      };
      peer.on('open', () => {
        dial();
        retryTimer = setInterval(dial, 2500);
      });
      peer.on('error', (err) => {
        if (err?.type === 'peer-unavailable') onStatus(`⚠️ Room ${clean} not open yet—still trying...`);
        else onStatus(`⚠️ Could not find Room ${clean}. Check code!`);
      });
      return true;
    } catch (e) { onStatus('⚠️ Could not load PvP network. Check internet!'); return false; }
  }
  function setReady(squad) {
    localSquad = squad; localReady = true;
    if (!conn || !conn.open) { onStatus(role === 'blue' ? `⏳ Ready! Waiting for Player 2 to join Room ${roomCode}...` : '⚠️ Not connected yet—tap Join first!'); return; }
    conn.send({ type: 'ready', squad: localSquad });
    if (remoteSquad) onMatched(role, localSquad, remoteSquad);
    else onStatus('⏳ Ready! Waiting for opponent to tap Ready...');
  }
  function resetRound(notify = false) {
    localReady = false; remoteSquad = null; localSquad = [];
    if (notify && conn && conn.open) conn.send({ type: 'rematch' });
  }
  function close() {
    if (retryTimer) { clearInterval(retryTimer); retryTimer = null; }
    localReady = false; remoteSquad = null; localSquad = [];
    try { if (conn) conn.close(); if (peer) peer.destroy(); } catch {}
    conn = null; peer = null; role = null;
  }
  return { host: hostRoom, hostRoom, joinRoom, setReady, resetRound, close, getRole: () => role, getCode: () => roomCode };
}
