import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Home, LogOut, RotateCcw, Trophy, Users } from 'lucide-react';
import { api } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import { useGameContext, useRoom } from '../context/GameContext';
import LetterTile from '../components/LetterTile';

const SQUARE = { correct: 'bg-correct', present: 'bg-present', absent: 'bg-zinc-400 dark:bg-zinc-600' };

export default function Results() {
  const roomCode = useParams().roomCode.toUpperCase();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { startMatch } = useGameContext();
  const { state, error } = useRoom(roomCode);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  // The host started a rematch: follow everyone back into the game.
  useEffect(() => {
    if (state?.room.status === 'PLAYING') navigate(`/room/${roomCode}/play`, { replace: true });
  }, [state?.room.status, roomCode, navigate]);

  if (error) return <p className="text-center text-red-500">{error} <Link to="/" className="underline">Back home</Link></p>;
  const game = state?.game;
  if (!state || !game || game.status !== 'FINISHED') return <p className="text-center text-zinc-500">Loading results…</p>;

  const isHost = state.room.hostId === player.id;
  const winner = game.reveal.find((p) => p.playerId === game.winnerId);

  const rows = game.reveal
    .map((p) => {
      const greens = p.guesses.map((g) => g.feedback.filter((f) => f === 'correct').length);
      return { ...p, solved: p.playerId === game.winnerId, best: Math.max(0, ...greens), attempts: p.guesses.length };
    })
    .sort((a, b) => Number(b.solved) - Number(a.solved) || b.best - a.best || a.attempts - b.attempts);

  const playAgain = async () => {
    setBusy(true);
    setActionError('');
    try { await startMatch(roomCode); } catch (err) { setActionError(err.message); setBusy(false); }
  };
  const leave = async () => {
    try { await api.leaveRoom(roomCode); } catch { /* already gone */ }
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <section className="space-y-4 text-center">
        <Trophy size={40} className={`mx-auto ${winner ? 'text-present' : 'text-zinc-400'}`} />
        <h1 className="text-3xl font-extrabold">
          {winner ? (winner.playerId === player.id ? 'You won!' : `${winner.username} wins!`) : 'Nobody solved it'}
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400">The word was</p>
        <div className="mx-auto grid max-w-[16rem] grid-cols-5 gap-1.5">
          {[...game.answer].map((l, i) => <LetterTile key={i} letter={l} state="correct" />)}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Final leaderboard</h2>
        {rows.map((p, i) => (
          <div key={p.playerId} className={`flex items-center gap-4 rounded-xl border p-3 ${p.solved ? 'border-correct bg-correct/5' : 'border-zinc-200 dark:border-zinc-700'}`}>
            <div className="w-6 text-center text-lg font-bold text-zinc-500">{i + 1}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{p.username}{p.playerId === player.id && ' (you)'}</div>
              <div className="text-sm text-zinc-500 dark:text-zinc-400">
                {p.solved ? `Solved in ${p.attempts}` : `${p.attempts} attempt${p.attempts === 1 ? '' : 's'}, best ${p.best}/5 green`}
              </div>
            </div>
            <div className="space-y-0.5" aria-hidden="true">
              {p.guesses.map((g, r) => (
                <div key={r} className="flex gap-0.5">
                  {g.feedback.map((f, c) => <span key={c} className={`h-2.5 w-2.5 rounded-sm ${SQUARE[f]}`} />)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {actionError && <p className="text-center text-sm text-red-500">{actionError}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {isHost ? (
          <button onClick={playAgain} disabled={busy || state.members.length < 2} className="inline-flex items-center gap-2 rounded-xl bg-correct px-5 py-3 font-bold text-white hover:brightness-110 disabled:opacity-50"><RotateCcw size={16} /> Play again</button>
        ) : (
          <span className="inline-flex items-center rounded-xl bg-zinc-100 px-5 py-3 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">Waiting for the host to start a new match…</span>
        )}
        <Link to={`/room/${roomCode}`} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-5 py-3 font-semibold dark:border-zinc-600"><Users size={16} /> Return to lobby</Link>
        <button onClick={leave} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-5 py-3 font-semibold dark:border-zinc-600"><LogOut size={16} /> Leave room</button>
        <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-5 py-3 font-semibold dark:border-zinc-600"><Home size={16} /> Home</Link>
      </div>
    </div>
  );
}
