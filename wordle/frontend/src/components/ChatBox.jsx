import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';

export default function ChatBox({ messages, onSend, meId, disabled = false }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const submit = async (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    try {
      setError('');
      await onSend(value);
      setText('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex h-72 flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800 lg:h-80">
      <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
        {messages.length === 0 && <p className="text-zinc-500 dark:text-zinc-400">No messages yet. Say hi to the room.</p>}
        {messages.map((m) => {
          const mine = m.playerId === meId;
          return (
            <div key={m.id} className={mine ? 'text-right' : ''}>
              {!mine && <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">{m.username}</div>}
              <span className={`inline-block max-w-[85%] break-words rounded-2xl px-3 py-1.5 text-left ${mine ? 'bg-correct text-white' : 'bg-zinc-100 dark:bg-zinc-700'}`}>
                {m.message}
              </span>
            </div>
          );
        })}
      </div>
      {error && <p className="px-3 pb-1 text-xs text-red-500">{error}</p>}
      <form onSubmit={submit} className="flex gap-2 border-t border-zinc-200 p-2 dark:border-zinc-700">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          disabled={disabled}
          placeholder="Message the room"
          className="min-w-0 flex-1 rounded-lg bg-zinc-100 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-correct dark:bg-zinc-700"
        />
        <button type="submit" disabled={disabled || !text.trim()} aria-label="Send message" className="rounded-lg bg-correct px-3 text-white transition hover:brightness-110 disabled:opacity-50">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
