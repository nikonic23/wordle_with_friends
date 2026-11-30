import { Crown, Trophy } from 'lucide-react';

export default function PlayerCard({ member, maxAttempts = 6, isCurrent = false, isYou = false, isWinner = false, showProgress = false }) {
  const out = member.isEliminated;
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border bg-white p-3 transition dark:bg-zinc-800 ${
        isCurrent ? 'border-correct ring-2 ring-correct/40' : 'border-zinc-200 dark:border-zinc-700'
      } ${out ? 'opacity-60' : ''}`}
    >
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-lg font-bold uppercase dark:bg-zinc-700">
        {member.username[0]}
        <span
          title={member.online ? 'Online' : 'Offline'}
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-zinc-800 ${
            member.online ? 'bg-correct' : 'bg-zinc-400'
          }`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{member.username}</span>
          {isYou && <span className="rounded bg-zinc-100 px-1.5 text-xs dark:bg-zinc-700">you</span>}
          {member.isHost && <Crown size={14} className="shrink-0 text-present" aria-label="Host" />}
          {isWinner && <Trophy size={14} className="shrink-0 text-correct" aria-label="Winner" />}
        </div>

        {showProgress && (
          <div className="mt-1 flex items-center gap-2">
            <div className="flex gap-1" aria-label={`${member.attemptsUsed} of ${maxAttempts} attempts used`}>
              {Array.from({ length: maxAttempts }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 w-4 rounded-sm ${
                    i < member.attemptsUsed ? (out ? 'bg-zinc-500' : 'bg-present') : 'bg-zinc-200 dark:bg-zinc-700'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {out ? 'out' : member.bestCorrect > 0 ? `best: ${member.bestCorrect}/5 green` : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
