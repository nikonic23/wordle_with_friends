import { useEffect, useRef, useState } from 'react';
import LetterTile from './LetterTile';

export default function GameBoard({ guesses, current = '', maxAttempts = 6, shakeKey = 0 }) {
  const prevLength = useRef(guesses.length);
  const [revealRow, setRevealRow] = useState(-1);

  // Only animate rows that arrive while the board is on screen, not rows loaded on mount.
  useEffect(() => {
    if (guesses.length > prevLength.current) setRevealRow(guesses.length - 1);
    else if (guesses.length < prevLength.current) setRevealRow(-1);
    prevLength.current = guesses.length;
  }, [guesses.length]);

  const rows = [];
  for (let r = 0; r < maxAttempts; r++) {
    const submitted = guesses[r];
    const isCurrent = r === guesses.length;
    const shake = isCurrent && shakeKey > 0;
    rows.push(
      <div key={`${r}-${shake ? shakeKey : 0}`} className={`grid grid-cols-5 gap-1.5 ${shake ? 'animate-shake' : ''}`}>
        {Array.from({ length: 5 }, (_, c) => {
          if (submitted) {
            return (
              <LetterTile
                key={c}
                letter={submitted.guess[c]}
                state={submitted.feedback[c]}
                reveal={r === revealRow}
                delay={c * 300}
              />
            );
          }
          const letter = isCurrent ? current[c] ?? '' : '';
          return <LetterTile key={c} letter={letter} state={letter ? 'filled' : 'empty'} />;
        })}
      </div>,
    );
  }

  return <div className="mx-auto grid w-full max-w-[19rem] gap-1.5 sm:max-w-xs" aria-label="Game board">{rows}</div>;
}
