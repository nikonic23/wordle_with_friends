import { useEffect } from 'react';
import { CornerDownLeft, Delete } from 'lucide-react';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const LOOK = {
  correct: 'bg-correct text-white',
  present: 'bg-present text-white',
  absent: 'bg-zinc-500 text-white dark:bg-zinc-700',
  none: 'bg-zinc-200 text-zinc-900 hover:bg-zinc-300 dark:bg-zinc-600 dark:text-white dark:hover:bg-zinc-500',
};

export default function Keyboard({ onLetter, onEnter, onBackspace, letterStates = {}, disabled = false }) {
  // Physical keyboard support (ignored while typing in the chat box).
  useEffect(() => {
    if (disabled) return undefined;
    const handle = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      if (el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        onEnter();
      } else if (e.key === 'Backspace') onBackspace();
      else if (/^[a-zA-Z]$/.test(e.key)) onLetter(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [disabled, onLetter, onEnter, onBackspace]);

  const Key = ({ children, onClick, look = LOOK.none, wide, label }) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-12 items-center justify-center rounded-md text-sm font-bold uppercase transition active:scale-95 disabled:opacity-60 sm:h-14 ${
        wide ? 'flex-[1.5]' : 'flex-1'
      } ${look}`}
    >
      {children}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-xl select-none space-y-1.5">
      {ROWS.map((row, i) => (
        <div key={row} className="flex gap-1.5">
          {i === 1 && <div className="flex-[0.5]" />}
          {i === 2 && (
            <Key wide onClick={onEnter} label="Enter">
              <CornerDownLeft size={18} />
            </Key>
          )}
          {[...row].map((ch) => (
            <Key key={ch} onClick={() => onLetter(ch)} look={LOOK[letterStates[ch]] ?? LOOK.none}>
              {ch}
            </Key>
          ))}
          {i === 2 && (
            <Key wide onClick={onBackspace} label="Backspace">
              <Delete size={18} />
            </Key>
          )}
          {i === 1 && <div className="flex-[0.5]" />}
        </div>
      ))}
    </div>
  );
}
