export function createPvpManager(onStatus, onMatched) {
  let PeerCls = null, peer = null, conn = null, role = null, roomCode = '', localSquad = [], remoteSquad = null, localReady = false;
  async function ensurePeerLib() {
    if (PeerCls) return PeerCls;
    const mod = await import('https://esm.sh');
    PeerCls = mod.Peer || mod.default;
    return PeerCls;
  }
  function wireConn(c) {
    conn = c;
    c.on('open', () => {
      onStatus(role === 'blue' ? `🟢 Sister Connected! Build Blue & tap Ready!` : `🟢 Connected to Room ${roomCode}! Build Red & tap Ready!`);
      if (localReady) c.send({ type: 'ready', squad: localSquad });
    });
    c.on('data', (msg) => {
      if (msg && msg.type === 'ready') {
        remoteSquad = msg.squad || [];
        if (localReady) onMatched(role, localSquad, remoteSquad);
        else onStatus(`⚡ Opponent is READY! Finish placing & tap Ready!`);
      } else if (msg && msg.type === 'rematch') {
        localReady = false; remoteSquad = null;
        onStatus(`🔄 Rematch! Place your squad & tap Ready!`);
      }
    });
    c.on('close', () => { conn = null; onStatus('⚠️ Opponent disconnected. Tap Host or Join.'); });
  }
  async function hostRoom() {
    close(); role = 'blue'; roomCode = String(Math.floor(1000 + Math.random() * 9000));
    onStatus(`⏳ Creating Room ${roomCode}...`);
    const Peer = await ensurePeerLib();
    peer = new Peer('johnny-pvp-' + roomCode);
    peer.on('open', () => onStatus(`📡 Room Code: ${roomCode} (Tell sister to Join!)`));
    peer.on('connection', (c) => wireConn(c));
    peer.on('error', () => onStatus(`⚠️ Room busy—tap Host again!`));
    return roomCode;
  }
  async function joinRoom(code) {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) { onStatus('Enter the 4-digit Room Code!'); return false; }
    close(); role = 'red'; roomCode = clean;
    onStatus(`⏳ Joining Room ${clean}...`);
    const Peer = await ensurePeerLib();
    peer = new Peer();
    peer.on('open', () => wireConn(peer.connect('johnny-pvp-' + clean)));
    peer.on('error', () => onStatus(`⚠️ Could not find Room ${clean}. Check code!`));
    return true;
  }
  function setReady(squad) {
    localSquad = squad; localReady = true;
    if (!conn || !conn.open) { onStatus(role === 'blue' ? `✅ Ready! Waiting for sister to join Room ${roomCode}...` : `⏳ Not connected yet—tap Join first!`); return; }
    conn.send({ type: 'ready', squad: localSquad });
    if (remoteSquad) onMatched(role, localSquad, remoteSquad);
    else onStatus(`✅ Ready! Waiting for opponent to tap Ready...`);
  }
  function resetRound(notify = false) {
    localReady = false; remoteSquad = null; localSquad = [];
    if (notify && conn && conn.open) conn.send({ type: 'rematch' });
  }
  function close() {
    localReady = false; remoteSquad = null; localSquad = [];
    try { conn?.close(); peer?.destroy(); } catch {}
    conn = null; peer = null; role = null;
  }
  return { hostRoom, joinRoom, setReady, resetRound, close, getRole: () => role, getCode: () => roomCode };
}
