# Wordle with Friends

Solo Wordle plus private, turn-based multiplayer rooms with live chat.
React + Vite + Tailwind on Vercel, Express + Socket.IO on Render, PostgreSQL (Prisma) on Supabase.

```
wordle/
├── backend/    Express API, Socket.IO, game engine, Prisma schema
└── frontend/   React + Vite + Tailwind app
```

## 1. Run it locally

You need Node 18.18+ and a PostgreSQL database (a free Supabase project works, or any local Postgres).

```bash
# backend
cd backend
cp .env.example .env          # fill in DATABASE_URL, DIRECT_URL and the two secrets
npm install
npm run db:migrate -- --name init   # creates prisma/migrations (commit this folder)
npm run dev                   # http://localhost:5000

# frontend (second terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Leave `VITE_API_URL` / `VITE_SOCKET_URL` unset in development: Vite proxies `/api` and `/socket.io`
to port 5000, so the session cookie stays same-origin.

To try multiplayer alone, open a second browser profile (or a private window) so you get a second guest session.

Engine tests (no database needed): `cd backend && npm test`

## 2. Deploy

**Supabase**: create a project. Under *Project Settings → Database* copy two connection strings:
the **Transaction pooler** (port 6543) as `DATABASE_URL` with `?pgbouncer=true` appended, and the
**direct/session** connection (port 5432) as `DIRECT_URL`.

**Render** (Web Service, root directory `backend`):

| Setting | Value |
|---|---|
| Build command | `npm install && npx prisma migrate deploy` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Environment: `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL` (exact Vercel origin, no trailing slash),
`SESSION_SECRET`, `INVITE_SECRET`. Render provides `PORT` itself.
Free instances sleep when idle; the first request after a nap takes a while.

**Vercel** (root directory `frontend`, framework Vite): set `VITE_API_URL` and `VITE_SOCKET_URL` to your Render URL.
`vercel.json` makes invite links like `/room/ABC123?invite=…` work on refresh.

### Cookies across two domains

The session lives in an `HttpOnly; Secure; SameSite=None` cookie, as the spec asks. Because Vercel and Render
are different sites, some browsers (notably Safari, and Chrome with third-party cookies blocked) will refuse it.
The fix is to serve both from one registrable domain, for example `play.example.com` (Vercel) and
`api.example.com` (Render), and then use `SameSite=None` as-is or switch to `Lax`. Do this before sharing the link widely.

## 3. What was added beyond the spec

The structure you defined is unchanged. Additions:

| Addition | Why |
|---|---|
| `POST /api/games/:gameId/guess` | Solo guesses need an HTTP endpoint; the spec left it undefined |
| `POST /api/rooms/:roomCode/invite` | Only a hash of the invite token is stored, so the host can mint a fresh link when the original is lost |
| `GET /api/health` | Render health check |
| Socket event `game:skipTurn` | Host-only; lets the match continue if the player whose turn it is stays disconnected |
| `DIRECT_URL`, `STRICT_DICTIONARY` env vars | Supabase pooler + migrations; optional strict word checking |
| `backend/src/{config,db,utils,middleware,services,routes,sockets}` | The spec defined the frontend tree only; this is the backend layout |
| `backend/tests/engine.test.js` | Tests for the standalone game engine |
| `frontend/src/{main.jsx,index.css}`, Vite/Tailwind/PostCSS config, `vercel.json` | Required scaffolding |

## 4. Behaviour notes

- **Turns**: the server picks a random turn order at match start, validates turn, word and attempts, and updates the turn
  inside a PostgreSQL transaction holding a row lock on the game (plus a `version` counter).
- **Privacy**: your letters and colours go only to you. Opponents see attempts used, whether someone is out, and each
  player's best green count. `answerWord` is returned only once the game is finished.
- **Disconnects**: turn and game state live in the database, so a refresh or reconnect resumes exactly where you were.
  The host can skip a turn only while that player is offline.
- **Leaving** mid-match removes you; if it was your turn, the next player is up. If the host leaves, the longest-standing member becomes host.
- **Dictionary**: any 5-letter word is accepted by default (about 600 common words are used as answers).
  For real validation, put a word list (one word per line) in `backend/src/engine/valid-guesses.txt` and set `STRICT_DICTIONARY=true`.
- **Invite links**: 128-bit random token, stored as an HMAC hash, compared in constant time, and stripped from the address bar on arrival.
