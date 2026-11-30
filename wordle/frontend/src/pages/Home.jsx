import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, LogIn, Pencil, Play, Users } from 'lucide-react';
import LetterTile from '../components/LetterTile';
import { usePlayer } from '../context/PlayerContext';

const LOGO = [['W', 'correct'], ['O', 'present'], ['R', 'absent'], ['D', 'correct'], ['L', 'present'], ['E', 'correct']];

function Action({ to, icon: Icon, title, text }) {
  return (
    <Link to={to} className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-correct hover:shadow-md dark:border-zinc-700 dark:bg-zinc-800">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-correct/10 text-correct"><Icon size={24} /></span>
      <span>
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-sm text-zinc-500 dark:text-zinc-400">{text}</span>
      </span>
    </Link>
  );
}

export default function Home() {
  const { player, rename } = usePlayer();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(player.username);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    try {
      await rename(name);
      setEditing(false);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-8 py-6">
      <div className="space-y-4 text-center">
        <div className="flex justify-center gap-1.5">
          {LOGO.map(([l, s], i) => (
            <div key={i} className="h-11 w-11 sm:h-14 sm:w-14"><LetterTile letter={l} state={s} /></div>
          ))}
        </div>
        <p className="text-zinc-500 dark:text-zinc-400">Six tries to find the word. Play alone, or take turns with friends in a private room.</p>
      </div>

      <div className="space-y-3">
        <Action to="/solo" icon={Play} title="Play solo" text="Classic Wordle, six attempts." />
        <Action to="/create" icon={Users} title="Create a room" text="Invite 1–5 friends and take turns on one secret word." />
        <Action to="/join" icon={LogIn} title="Join a room" text="Paste an invite link or enter a room code." />
      </div>

      <div className="text-center text-sm text-zinc-500 dark:text-zinc-400">
        {editing ? (
          <form onSubmit={save} className="flex items-center justify-center gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} aria-label="Username" className="w-40 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100" />
            <button aria-label="Save name" className="rounded-lg bg-correct p-2 text-white"><Check size={16} /></button>
          </form>
        ) : (
          <button onClick={() => { setName(player.username); setEditing(true); }} className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white">
            Playing as <strong className="text-zinc-900 dark:text-zinc-100">{player.username}</strong> <Pencil size={13} />
          </button>
        )}
        {error && <p className="mt-1 text-red-500">{error}</p>}
      </div>
    </div>
  );
}
