import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';

// Accepts a pasted invite link or a plain code.
function parse(input) {
  const text = input.trim();
  try {
    const url = new URL(text);
    const match = url.pathname.match(/\/room\/([A-Za-z0-9]+)/);
    return { code: (match?.[1] || '').toUpperCase(), invite: url.searchParams.get('invite') || '' };
  } catch {
    return { code: text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), invite: '' };
  }
}

const inputCls = 'w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-lg outline-none focus:border-correct focus:ring-2 focus:ring-correct/40 dark:border-zinc-600 dark:bg-zinc-800';

export default function JoinRoom() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState((params.get('code') || '').toUpperCase());
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onCode = (value) => {
    if (/[/:]/.test(value)) {
      const parsed = parse(value);
      setCode(parsed.code);
      if (parsed.invite) setInvite(parsed.invite);
    } else setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
  };

  const join = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.joinRoom(code, invite.trim());
      navigate(`/room/${code}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={join} className="mx-auto max-w-md space-y-5 py-6">
      <h1 className="text-3xl font-extrabold">Join a room</h1>
      <p className="text-zinc-500 dark:text-zinc-400">Paste the invite link your host sent, or enter the room code and invite key.</p>
      <label className="block space-y-1.5">
        <span className="font-semibold">Room code or invite link</span>
        <input value={code} onChange={(e) => onCode(e.target.value)} placeholder="ABC123" className={`${inputCls} font-mono tracking-widest`} autoFocus />
      </label>
      <label className="block space-y-1.5">
        <span className="font-semibold">Invite key</span>
        <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Filled in automatically from a link" className={inputCls} />
      </label>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <button disabled={busy || code.length !== 6 || !invite.trim()} className="w-full rounded-xl bg-correct py-3 text-lg font-bold text-white transition hover:brightness-110 disabled:opacity-50">
        {busy ? 'Joining…' : 'Join room'}
      </button>
    </form>
  );
}
