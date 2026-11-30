import { useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { GameProvider, useGameContext } from './context/GameContext';
import ThemeToggle from './components/ThemeToggle';
import LetterTile from './components/LetterTile';
import Home from './pages/Home';
import SoloGame from './pages/SoloGame';
import CreateRoom from './pages/CreateRoom';
import JoinRoom from './pages/JoinRoom';
import Lobby from './pages/Lobby';
import MultiplayerGame from './pages/MultiplayerGame';
import Results from './pages/Results';

const inputCls =
  'w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-lg outline-none focus:border-correct focus:ring-2 focus:ring-correct/40 dark:border-zinc-600 dark:bg-zinc-800';

/** Shown to anyone without a session, including people arriving from an invite link. */
function UsernameGate() {
  const { register } = usePlayer();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const invited = window.location.pathname.startsWith('/room/');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(name);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex justify-end p-3"><ThemeToggle /></div>
      <form onSubmit={submit} className="animate-rise mx-auto my-auto w-full max-w-sm space-y-4 px-6 pb-24">
        <div className="flex justify-center gap-1.5">
          {['W', 'O', 'R', 'D', 'L', 'E'].map((l, i) => (
            <div key={i} className="h-10 w-10"><LetterTile letter={l} state={['correct', 'present', 'absent', 'correct', 'present', 'correct'][i]} /></div>
          ))}
        </div>
        <h1 className="text-center text-2xl font-bold">{invited ? "You've been invited to a match" : 'Pick a name to play'}</h1>
        <p className="text-center text-zinc-500 dark:text-zinc-400">No account needed. Your name is only shown to the people in your rooms.</p>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Your name" aria-label="Username" className={inputCls} />
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button disabled={busy || name.trim().length < 2} className="w-full rounded-xl bg-correct py-3 text-lg font-bold text-white transition hover:brightness-110 disabled:opacity-50">
          {busy ? 'Joining…' : 'Continue'}
        </button>
      </form>
    </div>
  );
}

function Layout() {
  const { player } = usePlayer();
  const { notice, connected } = useGameContext();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="text-xl font-extrabold tracking-tight">Wordle<span className="text-correct">.</span>friends</Link>
          <div className="flex items-center gap-2 text-sm">
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-correct' : 'bg-zinc-400'}`} title={connected ? 'Connected' : 'Offline'} />
            <span className="hidden font-semibold sm:inline">{player.username}</span>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6"><Outlet /></main>
      {notice && (
        <div role="status" className="animate-rise fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white shadow-lg dark:bg-white dark:text-zinc-900">
          {notice}
        </div>
      )}
    </div>
  );
}

function Shell() {
  const { player, loading } = usePlayer();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-zinc-500">Loading…</div>;
  if (!player) return <UsernameGate />;
  return (
    <GameProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/solo" element={<SoloGame />} />
          <Route path="/create" element={<CreateRoom />} />
          <Route path="/join" element={<JoinRoom />} />
          <Route path="/room/:roomCode" element={<Lobby />} />
          <Route path="/room/:roomCode/play" element={<MultiplayerGame />} />
          <Route path="/room/:roomCode/results" element={<Results />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </GameProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PlayerProvider>
        <Shell />
      </PlayerProvider>
    </BrowserRouter>
  );
}
