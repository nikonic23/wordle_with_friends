import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import useGame from '../hooks/useGame';
import GameBoard from '../components/GameBoard';
import Keyboard from '../components/Keyboard';
import Modal from '../components/Modal';
import LetterTile from '../components/LetterTile';

const STORAGE_KEY = 'wordle:soloGameId';

export default function SoloGame() {
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [showResult, setShowResult] = useState(false);

  const startNew = useCallback(async () => {
    const g = await api.startSolo();
    localStorage.setItem(STORAGE_KEY, g.id);
    setGame(g);
    setShowResult(false);
  }, []);

  // Resume an unfinished game after a refresh, otherwise start a fresh one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const savedId = localStorage.getItem(STORAGE_KEY);
        if (savedId) {
          try {
            const saved = await api.getGame(savedId);
            if (saved.status === 'ACTIVE') {
              if (!cancelled) setGame(saved);
              return;
            }
          } catch {
            /* stale id: fall through and start a new game */
          }
        }
        const g = await api.startSolo();
        localStorage.setItem(STORAGE_KEY, g.id);
        if (!cancelled) setGame(g);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const submit = async (guess) => {
    const r = await api.soloGuess(game.id, guess);
    setGame((g) => ({
      ...g,
      guesses: [...g.guesses, { guess: r.guess, feedback: r.feedback, attemptNumber: r.attemptNumber }],
      status: r.finished ? 'FINISHED' : 'ACTIVE',
      winnerId: r.solved ? 'me' : null,
      answer: r.answer ?? g.answer,
    }));
    if (r.finished) setTimeout(() => setShowResult(true), 1900); // wait for the flip animation
  };

  const guesses = game?.guesses ?? [];
  const ui = useGame({ guesses, onSubmit: submit, locked: !game || game.status !== 'ACTIVE' });
  const won = Boolean(game?.winnerId);

  if (error) return <p className="text-center text-red-500">{error} <Link className="underline" to="/">Back home</Link></p>;
  if (!game) return <p className="text-center text-zinc-500">Picking a word…</p>;

  return (
    <div className="relative mx-auto flex max-w-xl flex-col items-center gap-6">
      <div className="h-6 text-center">
        {ui.message && <span className="animate-rise rounded-md bg-zinc-900 px-3 py-1 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900">{ui.message}</span>}
      </div>
      <GameBoard guesses={guesses} current={ui.current} maxAttempts={game.maxAttempts} shakeKey={ui.shake} />
      <Keyboard onLetter={ui.onLetter} onEnter={ui.onEnter} onBackspace={ui.onBackspace} letterStates={ui.letterStates} disabled={game.status !== 'ACTIVE'} />

      {game.status === 'FINISHED' && !showResult && (
        <button onClick={() => setShowResult(true)} className="text-sm underline">Show result</button>
      )}

      {showResult && (
        <Modal title={won ? `Solved in ${guesses.length}!` : 'Out of attempts'} onClose={() => setShowResult(false)}>
          <p className="mb-3 text-zinc-500 dark:text-zinc-400">{won ? 'Nicely done. The word was:' : 'The word was:'}</p>
          <div className="mb-5 grid grid-cols-5 gap-1.5">
            {[...(game.answer ?? '')].map((l, i) => <LetterTile key={i} letter={l} state="correct" />)}
          </div>
          <div className="flex gap-2">
            <button onClick={startNew} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-correct py-2.5 font-bold text-white hover:brightness-110"><RotateCcw size={16} /> Play again</button>
            <Link to="/" className="flex-1 rounded-xl border border-zinc-300 py-2.5 text-center font-bold dark:border-zinc-600">Home</Link>
          </div>
        </Modal>
      )}
    </div>
  );
}
