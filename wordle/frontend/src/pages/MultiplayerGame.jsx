import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SkipForward } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useGameContext, useRoom } from '../context/GameContext';
import useGame from '../hooks/useGame';
import GameBoard from '../components/GameBoard';
import Keyboard from '../components/Keyboard';
import PlayerCard from '../components/PlayerCard';
import ChatBox from '../components/ChatBox';

export default function MultiplayerGame() {
  const roomCode = useParams().roomCode.toUpperCase();
  const navigate = useNavigate();
  const { player } = usePlayer();
  const { chat, sendChat, submitGuess, skipTurn } = useGameContext();
  const { state, error } = useRoom(roomCode);

  const game = state?.game ?? null;
  const me = state?.members.find((m) => m.playerId === player.id);
  const isMyTurn = game?.status === 'ACTIVE' && game.currentTurnPlayerId === player.id;
  const eliminated = Boolean(me?.isEliminated);

  const ui = useGame({
    guesses: game?.myGuesses ?? [],
    onSubmit: (word) => submitGuess(game.id, word),
    locked: !isMyTurn,
  });

  // Move on when the match ends (after the last flip finishes) or if the room went back to the lobby.
  const roomStatus = state?.room.status;
  const gameStatus = game?.status;
  useEffect(() => {
    if (roomStatus === 'WAITING') navigate(`/room/${roomCode}`, { replace: true });
    if (gameStatus === 'FINISHED') {
      const t = setTimeout(() => navigate(`/room/${roomCode}/results`, { replace: true }), 2400);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [roomStatus, gameStatus, roomCode, navigate]);

  if (error) return <p className="text-center text-red-500">{error} <Link to="/join" className="underline">Join a room</Link></p>;
  if (!state || !game) return <p className="text-center text-zinc-500">Loading match…</p>;

  const current = state.members.find((m) => m.playerId === game.currentTurnPlayerId);
  const isHost = state.room.hostId === player.id;
  const currentOffline = game.status === 'ACTIVE' && current && !current.online;

  let banner = 'Match over';
  let bannerCls = 'bg-zinc-100 dark:bg-zinc-800';
  if (game.status === 'ACTIVE') {
    if (isMyTurn) { banner = 'Your turn: make a guess'; bannerCls = 'bg-correct text-white'; }
    else if (eliminated) banner = "You're out of attempts. Watching the rest.";
    else banner = `${current?.username ?? 'Someone'} is guessing…`;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="flex flex-col items-center gap-5">
        <div className={`w-full max-w-xl rounded-xl px-4 py-3 text-center font-bold ${bannerCls}`} aria-live="polite">{banner}</div>

        {currentOffline && (
          <div className="flex w-full max-w-xl items-center justify-between gap-3 rounded-xl border border-present/50 bg-present/10 px-4 py-2 text-sm">
            <span>{current.username} is disconnected. Their turn and progress are kept.</span>
            {isHost && (
              <button onClick={() => skipTurn(game.id).catch(() => {})} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-present px-3 py-1.5 font-semibold text-white">
                <SkipForward size={14} /> Skip turn
              </button>
            )}
          </div>
        )}

        <div className="h-6">
          {ui.message && <span className="animate-rise rounded-md bg-zinc-900 px-3 py-1 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900">{ui.message}</span>}
        </div>
        <GameBoard guesses={game.myGuesses} current={ui.current} shakeKey={ui.shake} />
        <Keyboard onLetter={ui.onLetter} onEnter={ui.onEnter} onBackspace={ui.onBackspace} letterStates={ui.letterStates} disabled={!isMyTurn} />
      </section>

      <aside className="space-y-4">
        <div className="space-y-2">
          <h2 className="font-bold">Players</h2>
          {state.members.map((m) => (
            <PlayerCard key={m.playerId} member={m} showProgress isYou={m.playerId === player.id}
              isCurrent={game.status === 'ACTIVE' && m.playerId === game.currentTurnPlayerId}
              isWinner={game.winnerId === m.playerId} />
          ))}
        </div>
        <div className="space-y-2">
          <h2 className="font-bold">Chat</h2>
          <ChatBox messages={chat} meId={player.id} onSend={(text) => sendChat(roomCode, text)} />
        </div>
      </aside>
    </div>
  );
}
