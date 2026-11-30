import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const RANK = { absent: 1, present: 2, correct: 3 };

/**
 * Typing state shared by solo and multiplayer boards.
 * guesses: [{ guess, feedback: ['correct'|'present'|'absent' x5] }]
 * onSubmit(word): async; throw an Error to reject the guess (message is shown to the player)
 * locked: true when the player may not type (not their turn, game over...)
 */
export default function useGame({ guesses, onSubmit, locked }) {
  const [current, setCurrent] = useState('');
  const [shake, setShake] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef();

  const flash = useCallback((text) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 2200);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const letterStates = useMemo(() => {
    const states = {};
    for (const g of guesses) {
      [...g.guess].forEach((ch, i) => {
        const s = g.feedback[i];
        if (!states[ch] || RANK[s] > RANK[states[ch]]) states[ch] = s;
      });
    }
    return states;
  }, [guesses]);

  const disabled = locked || busy;

  const onLetter = useCallback(
    (ch) => {
      if (!disabled) setCurrent((c) => (c.length < 5 ? c + ch : c));
    },
    [disabled],
  );
  const onBackspace = useCallback(() => {
    if (!disabled) setCurrent((c) => c.slice(0, -1));
  }, [disabled]);

  const onEnter = useCallback(async () => {
    if (disabled) return;
    if (current.length < 5) {
      setShake((n) => n + 1);
      flash('Not enough letters');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(current);
      setCurrent('');
    } catch (err) {
      setShake((n) => n + 1);
      flash(err.message);
    } finally {
      setBusy(false);
    }
  }, [disabled, current, onSubmit, flash]);

  return { current, shake, message, busy, letterStates, onLetter, onBackspace, onEnter };
}
