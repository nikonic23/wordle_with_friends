import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, LogOut, Play } from 'lucide-react';
import { api } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import { useGameContext, useRoom } from '../context/GameContext';
import PlayerCard from '../components/PlayerCard';

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      window.prompt('Copy this:', text);
    }
  };
  return (
    <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold transition hover:border-correct dark:border-zinc-600">
      {done ? <Check size={14} className="text-correct" /> : <Copy size={14} />} {done ? 'Copied' : label}
    </button>
  );
}

export default function Lobby() {
  const roomCode = useParams().roomCode.toUpperCase();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { startMatch } = useGameContext();

  const [phase, setPhase] = useState('checking'); // checking | ready | error
  const [error, setError] = useState('');
  const [invite, setInvite] = useState(() => sessionStorage.getItem(`invite:${roomCode}`) || '');
  const [starting, setStarting] = useState(false);

  // Make sure this player is a member (joining with the invite token from the URL if needed).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const urlInvite = search.get('invite');
        const info = await api.getRoom(roomCode);
        if (!info.isMember) {
          if (!urlInvite) return navigate(`/join?code=${roomCode}`, { replace: true });
          await api.joinRoom(roomCode, urlInvite);
        }
        // Remove the secret from the address bar and history entry.
        if (urlInvite) navigate(`/room/${roomCode}`, { replace: true });
        if (!cancelled) setPhase('ready');
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setPhase('error');
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode]);

  const { state, error: channelError } = useRoom(roomCode, phase === 'ready');

  useEffect(() => {
    if (state?.room.status === 'PLAYING') navigate(`/room/${roomCode}/play`, { replace: true });
  }, [state?.room.status, roomCode, navigate]);

  const leave = async () => {
    try { await api.leaveRoom(roomCode); } catch { /* already gone */ }
    navigate('/');
  };

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      await startMatch(roomCode);
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  };

  const makeLink = async () => {
    try {
      const r = await api.rotateInvite(roomCode);
      sessionStorage.setItem(`invite:${roomCode}`, r.inviteToken);
      setInvite(r.inviteToken);
    } catch (err) {
      setError(err.message);
    }
  };

  if (phase === 'error' || channelError) {
    return <p className="text-center text-red-500">{error || channelError} <Link to="/" className="underline">Back home</Link></p>;
  }
  if (phase !== 'ready' || !state) return <p className="text-center text-zinc-500">Entering room…</p>;

  const isHost = state.room.hostId === player.id;
  const link = invite ? `${window.location.origin}/room/${roomCode}?invite=${invite}` : '';
  const rematch = state.room.status === 'FINISHED';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-700">
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Room code</div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="font-mono text-4xl font-extrabold tracking-[0.25em]">{roomCode}</div>
          <CopyButton text={roomCode} label="Copy code" />
        </div>

        {isHost ? (
          <div className="mt-4 space-y-2">
            {link ? (
              <div className="flex items-center gap-2">
                <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Invite link" className="min-w-0 flex-1 rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs dark:bg-zinc-800" />
                <CopyButton text={link} label="Copy link" />
              </div>
            ) : (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">This browser tab doesn't have the invite link any more.</p>
            )}
            <button onClick={makeLink} className="text-sm underline">{link ? 'Make a new link (the old one stops working)' : 'Create an invite link'}</button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">Ask the host for the invite link to bring more people in.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Players ({state.members.length}/{state.room.maxPlayers})</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {state.members.map((m) => <PlayerCard key={m.playerId} member={m} isYou={m.playerId === player.id} />)}
        </div>
      </section>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        {isHost ? (
          <button onClick={start} disabled={starting || state.members.length < 2} className="inline-flex items-center gap-2 rounded-xl bg-correct px-6 py-3 text-lg font-bold text-white transition hover:brightness-110 disabled:opacity-50">
            <Play size={18} /> {rematch ? 'Start a new match' : 'Start match'}
          </button>
        ) : (
          <p className="text-zinc-500 dark:text-zinc-400">Waiting for the host to start…</p>
        )}
        {isHost && state.members.length < 2 && <span className="text-sm text-zinc-500 dark:text-zinc-400">You need at least 2 players.</span>}
        <button onClick={leave} className="ml-auto inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-4 py-3 font-semibold dark:border-zinc-600"><LogOut size={16} /> Leave</button>
      </div>
    </div>
  );
}
