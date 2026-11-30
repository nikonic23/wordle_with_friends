const BASE = import.meta.env.VITE_API_URL ?? '';

async function call(method, path, body) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    credentials: 'include', // session cookie
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  guest: (username) => call('POST', '/players/guest', { username }),
  me: () => call('GET', '/players/me'),
  rename: (username) => call('PATCH', '/players/me', { username }),

  createRoom: (maxPlayers) => call('POST', '/rooms', { maxPlayers }),
  getRoom: (code) => call('GET', `/rooms/${code}`),
  joinRoom: (code, inviteToken) => call('POST', `/rooms/${code}/join`, { inviteToken }),
  leaveRoom: (code) => call('POST', `/rooms/${code}/leave`),
  rotateInvite: (code) => call('POST', `/rooms/${code}/invite`),

  startSolo: () => call('POST', '/games/solo'),
  getGame: (id) => call('GET', `/games/${id}`),
  soloGuess: (id, guess) => call('POST', `/games/${id}/guess`, { guess }),
  history: (id) => call('GET', `/games/${id}/history`),
};
