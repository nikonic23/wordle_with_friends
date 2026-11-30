import { Server } from 'socket.io';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { playerFromCookieHeader } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import { roomCodeSchema, chatText, idSchema, guessBody } from '../utils/validation.js';
import { assertMember, buildRoomState, getChatHistory, chatDto } from '../services/roomService.js';
import { startMultiplayerGame, submitMultiplayerGuess, skipTurn } from '../services/gameService.js';

export function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: config.frontendUrl, credentials: true },
    maxHttpBufferSize: 1e4,
  });

  const channel = (code) => `room:${code}`;
  const presence = new Map(); // roomCode -> Map(playerId -> open socket count)
  const wasOffline = new Set(); // "code:playerId" for players we announced as disconnected

  const isOnline = (code, playerId) => (presence.get(code)?.get(playerId) ?? 0) > 0;
  const onlineSet = (code) => new Set(presence.get(code)?.keys() ?? []);

  // Every socket gets its own view of the state (private guesses stay private).
  async function broadcastState(code) {
    try {
      const sockets = await io.in(channel(code)).fetchSockets();
      const online = onlineSet(code);
      await Promise.all(
        sockets.map(async (s) => {
          const state = await buildRoomState(code, s.data.player.id, online);
          if (state) s.emit('room:state', state);
        }),
      );
    } catch (err) {
      console.error('broadcastState failed:', err);
    }
  }

  function addPresence(socket, code) {
    if (socket.data.rooms.has(code)) return;
    socket.data.rooms.add(code);
    const playerId = socket.data.player.id;
    const counts = presence.get(code) ?? new Map();
    presence.set(code, counts);
    const before = counts.get(playerId) ?? 0;
    counts.set(playerId, before + 1);
    if (before === 0 && wasOffline.delete(`${code}:${playerId}`)) {
      io.to(channel(code)).emit('player:reconnected', { playerId });
    }
  }

  function removePresence(socket, code, { silent = false } = {}) {
    if (!socket.data.rooms.delete(code)) return;
    const playerId = socket.data.player.id;
    const counts = presence.get(code);
    if (!counts) return;
    const left = (counts.get(playerId) ?? 1) - 1;
    if (left > 0) return void counts.set(playerId, left);
    counts.delete(playerId);
    if (counts.size === 0) presence.delete(code);
    if (silent) return;
    wasOffline.add(`${code}:${playerId}`);
    io.to(channel(code)).emit('player:disconnected', { playerId });
    broadcastState(code);
  }

  const realtime = {
    io,
    broadcastState,
    emitToRoom: (code, event, payload) => io.to(channel(code)).emit(event, payload),
    // Called after a player leaves a room over REST: remove all of their sockets from it.
    detachPlayer(code, playerId) {
      const ids = io.sockets.adapter.rooms.get(`player:${playerId}`) ?? new Set();
      for (const id of [...ids]) {
        const s = io.sockets.sockets.get(id);
        if (!s) continue;
        s.leave(channel(code));
        removePresence(s, code, { silent: true });
      }
    },
  };

  io.use(async (socket, next) => {
    try {
      const player = await playerFromCookieHeader(socket.handshake.headers.cookie);
      if (!player) return next(new Error('unauthorized'));
      socket.data.player = { id: player.id, username: player.username };
      socket.data.rooms = new Set();
      next();
    } catch (err) {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const playerId = socket.data.player.id;
    socket.join(`player:${playerId}`);

    // Light flood protection: 30 events per 10 seconds per socket.
    const allowed = () => {
      const now = Date.now();
      const hits = (socket.data.hits ?? []).filter((t) => now - t < 10_000);
      hits.push(now);
      socket.data.hits = hits;
      return hits.length <= 30;
    };

    // Validates the payload with Zod, runs the handler and answers through the ack callback.
    const on = (event, schema, handler) =>
      socket.on(event, async (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        try {
          if (!allowed()) throw new AppError(429, 'You are sending too many requests');
          const data = schema.parse(payload ?? {});
          reply({ ok: true, ...((await handler(data)) ?? {}) });
        } catch (err) {
          if (err instanceof AppError) return reply({ ok: false, error: err.message });
          if (err instanceof z.ZodError) return reply({ ok: false, error: err.issues[0]?.message || 'Invalid request' });
          console.error(`Socket handler ${event} failed:`, err);
          reply({ ok: false, error: 'Something went wrong' });
        }
      });

    on('room:join', z.object({ roomCode: roomCodeSchema }), async ({ roomCode }) => {
      await assertMember(roomCode, playerId); // only real members may enter the channel
      socket.join(channel(roomCode));
      addPresence(socket, roomCode);
      const chat = await getChatHistory(roomCode);
      await broadcastState(roomCode);
      return { chat };
    });

    on('room:leave', z.object({ roomCode: roomCodeSchema }), async ({ roomCode }) => {
      socket.leave(channel(roomCode));
      removePresence(socket, roomCode);
    });

    on('room:start', z.object({ roomCode: roomCodeSchema }), async ({ roomCode }) => {
      const result = await startMultiplayerGame(roomCode, playerId);
      io.to(channel(roomCode)).emit('game:started', result);
      await broadcastState(roomCode);
      return { gameId: result.gameId };
    });

    on('game:submitGuess', z.object({ gameId: idSchema }).merge(guessBody), async ({ gameId, guess }) => {
      const r = await submitMultiplayerGuess({ playerId, gameId, rawGuess: guess });
      // Letters + colours go only to the player who guessed.
      io.to(`player:${playerId}`).emit('game:guessAccepted', {
        gameId, guess: r.guess, feedback: r.feedback, attemptNumber: r.attemptNumber, solved: r.solved,
      });
      if (r.finished) {
        io.to(channel(r.roomCode)).emit('game:finished', {
          gameId, winnerId: r.winnerId, winnerName: r.winnerName, answer: r.answer,
        });
      } else {
        io.to(channel(r.roomCode)).emit('game:turnChanged', {
          gameId, previousPlayerId: playerId, currentTurnPlayerId: r.nextPlayerId,
        });
      }
      await broadcastState(r.roomCode);
      return { solved: r.solved };
    });

    // Addition (host only): move past a player who is disconnected.
    on('game:skipTurn', z.object({ gameId: idSchema }), async ({ gameId }) => {
      const r = await skipTurn({ playerId, gameId, isOnline });
      io.to(channel(r.roomCode)).emit('game:turnChanged', {
        gameId, previousPlayerId: r.skippedPlayerId, currentTurnPlayerId: r.currentTurnPlayerId,
      });
      await broadcastState(r.roomCode);
    });

    on('chat:send', z.object({ roomCode: roomCodeSchema, message: chatText }), async ({ roomCode, message }) => {
      const member = await assertMember(roomCode, playerId);
      const saved = await prisma.chatMessage.create({
        data: { roomId: member.roomId, playerId, message },
        include: { player: { select: { username: true } } },
      });
      io.to(channel(roomCode)).emit('chat:newMessage', chatDto(saved));
    });

    socket.on('disconnect', () => {
      for (const code of [...socket.data.rooms]) removePresence(socket, code);
    });
  });

  return realtime;
}
