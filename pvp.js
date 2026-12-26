export function createPvpManager(onStatus, onMatched) {
  let pollTimer = null, role = null, roomCode = '', connected = false, localSquad = [], remoteSquad = null, localReady = false, matched = false, seenIds = new Set();
  const topicUrl = (code) => 'https://' + 'ntfy.sh/johnny-pvp-' + code;
  async function postMsg(code, payload) {
    if (!code) return;
    try {
      await fetch(topicUrl(code), { method: 'POST', body: JSON.stringify({ ...payload, from: role, ts: Date.now() }) });
    } catch (_) {}
  }
  function handleMsg(msg) {
    if (!msg || !msg.type || msg.from === role) return;
    if (msg.type === 'hello') {
      if (!connected) {
        connected = true;
        postMsg(roomCode, { type: 'hello' });
        onStatus(role === 'blue' ? '✅ Player 2 Connected! Build Blue & tap FIGHT!' : `✅ Connected to Room ${roomCode}! Build Red & tap FIGHT!`);
        if (localReady) postMsg(roomCode, { type: 'ready', squad: localSquad });
      }
    } else if (msg.type === 'ready') {
      connected = true;
      remoteSquad = msg.squad || [];
      if (localReady && !matched) { matched = true; onMatched(role, localSquad, remoteSquad); }
      else if (!localReady) onStatus('⚔️ Opponent is READY! Finish placing & tap FIGHT!');
    } else if (msg.type === 'rematch') {
      localReady = false; remoteSquad = null; matched = false;
      onStatus('🔄 Rematch! Place your squad & tap FIGHT!');
    }
  }
  async function pollOnce(code) {
    if (!code || roomCode !== code) return;
    try {
      const res = await fetch(topicUrl(code) + '/json?poll=1&since=all', { cache: 'no-store' });
      const text = await res.text();
      for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        let outer = null;
        try { outer = JSON.parse(line); } catch (_) {}
        if (!outer || outer.event !== 'message' || !outer.id || seenIds.has(outer.id)) continue;
        seenIds.add(outer.id);
        let msg = null;
        try { msg = JSON.parse(outer.message); } catch (_) {}
        handleMsg(msg);
      }
    } catch (_) {}
  }
  function startPolling(code) {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    pollOnce(code);
    pollTimer = setInterval(() => pollOnce(code), 1200);
  }
  async function hostRoom() {
    close(); role = 'blue';
    roomCode = String(Math.floor(1000 + Math.random() * 9000));
    startPolling(roomCode);
    onStatus(`📡 Room Code: ${roomCode} (Tell Player 2 to Join!)`);
    return roomCode;
  }
  async function joinRoom(code) {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) { onStatus('⚠️ Enter the 4-digit Room Code!'); return false; }
    close(); role = 'red'; roomCode = clean;
    onStatus(`⏳ Joining Room ${clean}...`);
    await postMsg(clean, { type: 'hello' });
    startPolling(clean);
    return true;
  }
  function setReady(squad) {
    localSquad = squad; localReady = true;
    postMsg(roomCode, { type: 'ready', squad: localSquad });
    if (remoteSquad && !matched) { matched = true; onMatched(role, localSquad, remoteSquad); }
    else onStatus(connected ? '⏳ Ready! Waiting for opponent to tap FIGHT...' : `⏳ Ready! Waiting for Player 2 to join Room ${roomCode}...`);
  }
  function resetRound(notify = false) {
    localReady = false; remoteSquad = null; localSquad = []; matched = false;
    if (notify) postMsg(roomCode, { type: 'rematch' });
  }
  function close() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    seenIds.clear(); connected = false; localReady = false; remoteSquad = null; localSquad = []; matched = false; role = null;
  }
  return { host: hostRoom, hostRoom, joinRoom, setReady, resetRound, close, getRole: () => role, getCode: () => roomCode };
}
