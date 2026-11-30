import { useEffect, useState } from 'react';

const BASE = 'flex aspect-square select-none items-center justify-center border-2 text-2xl font-bold uppercase sm:text-3xl';
const LOOK = {
  empty: 'border-zinc-300 dark:border-zinc-700',
  filled: 'animate-pop border-zinc-500 dark:border-zinc-400',
  correct: 'border-correct bg-correct text-white',
  present: 'border-present bg-present text-white',
  absent: 'border-zinc-500 bg-zinc-500 text-white dark:border-zinc-700 dark:bg-zinc-700',
};

/**
 * state: empty | filled | correct | present | absent
 * reveal: play the flip; the colour changes at the halfway point, when the tile is edge-on.
 */
export default function LetterTile({ letter = '', state = 'empty', reveal = false, delay = 0 }) {
  const [shown, setShown] = useState(state);

  useEffect(() => {
    if (!reveal) {
      setShown(state);
      return undefined;
    }
    const t = setTimeout(() => setShown(state), delay + 250);
    return () => clearTimeout(t);
  }, [state, reveal, delay]);

  return (
    <div
      className={`${BASE} ${LOOK[shown]} ${reveal ? 'animate-flip' : ''}`}
      style={reveal ? { animationDelay: `${delay}ms` } : undefined}
    >
      {letter}
    </div>
  );
}
