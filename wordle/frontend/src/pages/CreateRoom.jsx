import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export default function CreateRoom() {
  const navigate = useNavigate();
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const room = await api.createRoom(maxPlayers);
      // Kept for this tab only, so the host can copy the invite link from the lobby.
      sessionStorage.setItem(`invite:${room.roomCode}`, room.inviteToken);
      navigate(`/room/${room.roomCode}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <h1 className="text-3xl font-extrabold">Create a room</h1>
      <p className="text-zinc-500 dark:text-zinc-400">Everyone gets the same secret word and takes turns, one guess each.</p>

      <div>
        <div className="mb-2 font-semibold">Maximum players</div>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Maximum players">
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} role="radio" aria-checked={maxPlayers === n} onClick={() => setMaxPlayers(n)}
              className={`rounded-xl border-2 py-3 text-lg font-bold transition ${maxPlayers === n ? 'border-correct bg-correct text-white' : 'border-zinc-300 hover:border-correct dark:border-zinc-600'}`}>
              {n}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
      <button onClick={create} disabled={busy} className="w-full rounded-xl bg-correct py-3 text-lg font-bold text-white transition hover:brightness-110 disabled:opacity-50">
        {busy ? 'Creating…' : 'Create room'}
      </button>
    </div>
  );
}
