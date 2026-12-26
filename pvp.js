export function createPvpManager(onStatus, onMatched) {
  let es = null, role = null, roomCode = '', connected = false, localSquad = [], remoteSquad = null, localReady = false, matched = false;
  const topicUrl = (code) => 'https://' + 'ntfy.sh/johnny-pvp-' + code;
  async function postMsg(code, payload) {
    if (!code) return;
    try {
      await fetch(topicUrl(code), { method: 'POST', body: JSON.stringify({ ...payload, from: role, ts: Date.now() }) });
    } catch (_) {}
  }
  function listenRoom(code) {
    if (es) { try { es.close(); } catch (_) {} es = null; }
    es = new EventSource(topicUrl(code) + '/sse?since=all');
    es.onmessage = (ev) => {
      let outer = null, msg = null;
      try { outer = JSON.parse(ev.data); msg = outer && outer.message ? JSON.parse(outer.message) : null; } catch (_) {}
      if (!msg || !msg.type || msg.from === role) return;
      if (msg.type === 'hello') {
        if (!connected) {
          connected = true;
          postMsg(code, { type: 'hello' });
          onStatus(role === 'blue' ? '✅ Player 2 Connected! Build Blue & tap FIGHT!' : `✅ Connected to Room ${code}! Build Red & tap FIGHT!`);
          if (localReady) postMsg(code, { type: 'ready', squad: localSquad });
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
    };
    es.onerror = () => {
      if (!connected) onStatus(`⚠️ Reconnecting to Room ${code}...`);
    };
  }
  async function hostRoom() {
    close(); role = 'blue';
    roomCode = String(Math.floor(1000 + Math.random() * 9000));
    listenRoom(roomCode);
    onStatus(`📡 Room Code: ${roomCode} (Tell Player 2 to Join!)`);
    return roomCode;
  }
  async function joinRoom(code) {
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) { onStatus('⚠️ Enter the 4-digit Room Code!'); return false; }
    close(); role = 'red'; roomCode = clean;
    onStatus(`⏳ Joining Room ${clean}...`);
    listenRoom(clean);
    await postMsg(clean, { type: 'hello' });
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
    if (es) { try { es.close(); } catch (_) {} es = null; }
    connected = false; localReady = false; remoteSquad = null; localSquad = []; matched = false; role = null;
  }
  return { host: hostRoom, hostRoom, joinRoom, setReady, resetRound, close, getRole: () => role, getCode: () => roomCode };
}
