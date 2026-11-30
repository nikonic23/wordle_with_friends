import { prisma, lockRoom } from '../db.js';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';
import { newToken, hashInvite, newRoomCode, safeEqual } from '../utils/tokens.js';
import { settleAfterLeave, toGuessDto } from './gameService.js';

export const inviteUrl = (roomCode, token) => `${config.frontendUrl}/room/${roomCode}?invite=${token}`;

export async function createRoom(hostId, maxPlayers) {
  const inviteToken = newToken(16); // 128 bits
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const room = await prisma.room.create({
        data: {
          roomCode: newRoomCode(),
          inviteTokenHash: hashInvite(inviteToken),
          hostId,
          maxPlayers,
          members: { create: { playerId: hostId, turnOrder: 0 } },
        },
      });
      return { room, inviteToken };
    } catch (err) {
      if (err.code !== 'P2002') throw err; // retry only on room code collision
    }
  }
  throw new AppError(500, 'Could not allocate a room code, please try again');
}

export async function rotateInvite(roomCode, playerId) {
  const room = await prisma.room.findUnique({ where: { roomCode } });
  if (!room) throw new AppError(404, 'Room not found');
  if (room.hostId !== playerId) throw new AppError(403, 'Only the host can create invite links');
  const inviteToken = newToken(16);
  await prisma.room.update({ where: { id: room.id }, data: { inviteTokenHash: hashInvite(inviteToken) } });
  return inviteToken;
}

export async function joinRoom(roomCode, player, inviteToken) {
  return prisma.$transaction(async (tx) => {
    await lockRoom(tx, roomCode); // makes the capacity check race-free
    const room = await tx.room.findUnique({ where: { roomCode }, include: { members: true } });
    if (!room) throw new AppError(404, 'Room not found');

    if (room.members.some((m) => m.playerId === player.id)) return { joined: false }; // re-entry needs no token

    if (!inviteToken || !safeEqual(hashInvite(inviteToken), room.inviteTokenHash)) {
      throw new AppError(403, 'Invalid invite link');
    }
    if (room.status === 'PLAYING') throw new AppError(409, 'This match has already started');
    if (room.members.length >= room.maxPlayers) throw new AppError(409, 'This room is full');

    await tx.roomMember.create({
      data: { roomId: room.id, playerId: player.id, turnOrder: room.members.length },
    });
    return { joined: true };
  });
}

export async function leaveRoom(roomCode, playerId) {
  return prisma.$transaction(async (tx) => {
    await lockRoom(tx, roomCode);
    const room = await tx.room.findUnique({ where: { roomCode }, include: { members: true } });
    if (!room) throw new AppError(404, 'Room not found');
    const me = room.members.find((m) => m.playerId === playerId);
    if (!me) throw new AppError(404, 'You are not in this room');

    const remaining = room.members.filter((m) => m.id !== me.id);
    if (remaining.length === 0) {
      await tx.room.delete({ where: { id: room.id } });
      return { roomDeleted: true };
    }
    if (room.hostId === playerId) {
      const newHost = [...remaining].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      await tx.room.update({ where: { id: room.id }, data: { hostId: newHost.playerId } });
    }
    if (room.status === 'PLAYING') await settleAfterLeave(tx, room, me);
    await tx.roomMember.delete({ where: { id: me.id } });
    return { roomDeleted: false };
  });
}

export async function assertMember(roomCode, playerId) {
  const member = await prisma.roomMember.findFirst({ where: { playerId, room: { roomCode } } });
  if (!member) throw new AppError(403, 'You are not a member of this room');
  return member;
}

export const chatDto = (m) => ({
  id: m.id, playerId: m.playerId, username: m.player.username, message: m.message, createdAt: m.createdAt,
});

export async function getChatHistory(roomCode) {
  const rows = await prisma.chatMessage.findMany({
    where: { room: { roomCode } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { player: { select: { username: true } } },
  });
  return rows.reverse().map(chatDto);
}

/**
 * The state one viewer is allowed to see.
 * - Public: members, attempts used, best green count, whose turn it is.
 * - Private: your own guesses and their feedback.
 * - The answer and everyone's guesses appear only after the game is finished.
 */
export async function buildRoomState(roomCode, viewerId, online = new Set()) {
  const room = await prisma.room.findUnique({
    where: { roomCode },
    include: {
      members: { include: { player: { select: { id: true, username: true } } }, orderBy: { turnOrder: 'asc' } },
    },
  });
  if (!room) return null;

  const game = await prisma.game.findFirst({ where: { roomId: room.id }, orderBy: { startedAt: 'desc' } });
  const best = {};
  let gameState = null;

  if (game) {
    const guesses = await prisma.guess.findMany({
      where: { gameId: game.id },
      orderBy: { createdAt: 'asc' },
      include: { player: { select: { username: true } } },
    });
    for (const g of guesses) {
      const greens = (g.feedback.match(/c/g) || []).length;
      best[g.playerId] = Math.max(best[g.playerId] ?? 0, greens);
    }
    const finished = game.status === 'FINISHED';
    const current = room.members.find((m) => m.id === game.currentTurnMemberId);

    let reveal = null;
    if (finished) {
      const byPlayer = new Map(room.members.map((m) => [m.playerId, { playerId: m.playerId, username: m.player.username, guesses: [] }]));
      for (const g of guesses) {
        if (!byPlayer.has(g.playerId)) byPlayer.set(g.playerId, { playerId: g.playerId, username: g.player.username, guesses: [] });
        byPlayer.get(g.playerId).guesses.push(toGuessDto(g));
      }
      reveal = [...byPlayer.values()];
    }

    gameState = {
      id: game.id,
      status: game.status,
      version: game.version,
      currentTurnPlayerId: current?.playerId ?? null,
      winnerId: game.winnerId,
      answer: finished ? game.answerWord : null,
      myGuesses: guesses.filter((g) => g.playerId === viewerId).map(toGuessDto),
      reveal,
    };
  }

  return {
    you: viewerId,
    room: { roomCode: room.roomCode, status: room.status, hostId: room.hostId, maxPlayers: room.maxPlayers },
    members: room.members.map((m) => ({
      playerId: m.playerId,
      username: m.player.username,
      turnOrder: m.turnOrder,
      attemptsUsed: m.attemptsUsed,
      isEliminated: m.isEliminated,
      isHost: m.playerId === room.hostId,
      online: online.has(m.playerId),
      bestCorrect: best[m.playerId] ?? 0,
    })),
    game: gameState,
  };
}
