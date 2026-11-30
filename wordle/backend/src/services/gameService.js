import crypto from 'node:crypto';
import { prisma, lockGame, lockRoom } from '../db.js';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';
import {
  MAX_ATTEMPTS, WORD_LENGTH, normalizeGuess, isWellFormed, scoreGuess, isSolved,
  encodeFeedback, decodeFeedback, nextActiveMember,
} from '../engine/gameEngine.js';
import { pickAnswer, isKnownWord } from '../engine/words.js';

const TX = { maxWait: 5000, timeout: 10000 };

export const toGuessDto = (g) => ({
  guess: g.guess,
  feedback: decodeFeedback(g.feedback),
  attemptNumber: g.attemptNumber,
});

function validateGuess(raw) {
  const guess = normalizeGuess(raw);
  if (!isWellFormed(guess)) throw new AppError(400, `Guess must be ${WORD_LENGTH} letters`);
  if (config.strictDictionary && !isKnownWord(guess)) throw new AppError(400, 'Not in word list');
  return guess;
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------ Solo ------------------------------ */

const gameDto = (game, guesses) => ({
  id: game.id,
  mode: game.mode,
  status: game.status,
  maxAttempts: MAX_ATTEMPTS,
  attemptsUsed: guesses.length,
  guesses: guesses.map(toGuessDto),
  winnerId: game.winnerId,
  answer: game.status === 'FINISHED' ? game.answerWord : null, // never before the game ends
});

export async function startSolo(playerId) {
  const game = await prisma.game.create({
    data: { mode: 'SOLO', soloPlayerId: playerId, answerWord: pickAnswer() },
  });
  return gameDto(game, []);
}

async function loadAuthorizedGame(gameId, playerId) {
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) throw new AppError(404, 'Game not found');
  if (game.mode === 'SOLO') {
    if (game.soloPlayerId !== playerId) throw new AppError(404, 'Game not found');
  } else {
    const involved =
      (await prisma.roomMember.findFirst({ where: { roomId: game.roomId, playerId } })) ||
      (await prisma.guess.findFirst({ where: { gameId, playerId } }));
    if (!involved) throw new AppError(404, 'Game not found');
  }
  return game;
}

export async function getGameState(gameId, playerId) {
  const game = await loadAuthorizedGame(gameId, playerId);
  const guesses = await prisma.guess.findMany({
    where: { gameId, ...(game.mode === 'MULTI' ? { playerId } : {}) },
    orderBy: { attemptNumber: 'asc' },
  });
  return gameDto(game, guesses);
}

export async function getHistory(gameId, playerId) {
  const game = await loadAuthorizedGame(gameId, playerId);
  if (game.status !== 'FINISHED') throw new AppError(403, 'History is available once the game is finished');
  const guesses = await prisma.guess.findMany({
    where: { gameId },
    orderBy: { createdAt: 'asc' },
    include: { player: { select: { username: true } } },
  });
  return {
    game: {
      id: game.id, mode: game.mode, answer: game.answerWord, winnerId: game.winnerId,
      startedAt: game.startedAt, finishedAt: game.finishedAt,
    },
    guesses: guesses.map((g) => ({ ...toGuessDto(g), playerId: g.playerId, username: g.player.username })),
  };
}

export async function submitSoloGuess({ playerId, gameId, rawGuess }) {
  const guess = validateGuess(rawGuess);
  return prisma.$transaction(async (tx) => {
    await lockGame(tx, gameId);
    const game = await tx.game.findUnique({ where: { id: gameId } });
    if (!game || game.mode !== 'SOLO' || game.soloPlayerId !== playerId) throw new AppError(404, 'Game not found');
    if (game.status !== 'ACTIVE') throw new AppError(409, 'This game is already over');

    const used = await tx.guess.count({ where: { gameId } });
    if (used >= MAX_ATTEMPTS) throw new AppError(409, 'No attempts left');

    const feedback = scoreGuess(guess, game.answerWord);
    const solved = isSolved(feedback);
    const attemptNumber = used + 1;
    await tx.guess.create({
      data: { gameId, playerId, guess, feedback: encodeFeedback(feedback), attemptNumber },
    });

    const finished = solved || attemptNumber >= MAX_ATTEMPTS;
    await tx.game.update({
      where: { id: gameId },
      data: {
        version: { increment: 1 },
        ...(finished ? { status: 'FINISHED', finishedAt: new Date(), winnerId: solved ? playerId : null } : {}),
      },
    });
    return { guess, feedback, attemptNumber, solved, finished, answer: finished ? game.answerWord : null };
  }, TX);
}

/* ---------------------------- Multiplayer ---------------------------- */

export async function startMultiplayerGame(roomCode, playerId) {
  return prisma.$transaction(async (tx) => {
    await lockRoom(tx, roomCode);
    const room = await tx.room.findUnique({ where: { roomCode }, include: { members: true } });
    if (!room) throw new AppError(404, 'Room not found');
    if (room.hostId !== playerId) throw new AppError(403, 'Only the host can start the match');
    if (room.status === 'PLAYING') throw new AppError(409, 'A match is already running');
    if (room.members.length < 2) throw new AppError(400, 'At least 2 players are needed');

    const order = shuffle(room.members); // random turn order so nobody always goes first
    for (let i = 0; i < order.length; i++) {
      await tx.roomMember.update({
        where: { id: order[i].id },
        data: { turnOrder: i, attemptsUsed: 0, isEliminated: false },
      });
    }
    const game = await tx.game.create({
      data: { mode: 'MULTI', roomId: room.id, answerWord: pickAnswer(), currentTurnMemberId: order[0].id },
    });
    await tx.room.update({ where: { id: room.id }, data: { status: 'PLAYING' } });
    return { gameId: game.id, firstPlayerId: order[0].playerId };
  }, TX);
}

export async function submitMultiplayerGuess({ playerId, gameId, rawGuess }) {
  const guess = validateGuess(rawGuess);
  return prisma.$transaction(async (tx) => {
    await lockGame(tx, gameId); // serialises simultaneous submissions
    const game = await tx.game.findUnique({
      where: { id: gameId },
      include: { room: { include: { members: { include: { player: { select: { username: true } } } } } } },
    });
    if (!game || game.mode !== 'MULTI') throw new AppError(404, 'Game not found');
    if (game.status !== 'ACTIVE') throw new AppError(409, 'This game is already over');

    const members = game.room.members;
    const me = members.find((m) => m.playerId === playerId);
    if (!me) throw new AppError(403, 'You are not in this room');
    if (game.currentTurnMemberId !== me.id) throw new AppError(409, 'It is not your turn');
    if (me.isEliminated || me.attemptsUsed >= MAX_ATTEMPTS) throw new AppError(409, 'You have no attempts left');

    const feedback = scoreGuess(guess, game.answerWord);
    const solved = isSolved(feedback);
    const attemptNumber = me.attemptsUsed + 1;
    const exhausted = !solved && attemptNumber >= MAX_ATTEMPTS;

    await tx.guess.create({
      data: { gameId, playerId, guess, feedback: encodeFeedback(feedback), attemptNumber },
    });
    await tx.roomMember.update({
      where: { id: me.id },
      data: { attemptsUsed: attemptNumber, isEliminated: exhausted },
    });

    const updated = members.map((m) => (m.id === me.id ? { ...m, attemptsUsed: attemptNumber, isEliminated: exhausted } : m));
    let finished = false;
    let winnerId = null;
    let next = null;
    if (solved) {
      finished = true;
      winnerId = playerId;
    } else {
      next = nextActiveMember(updated, me.id);
      if (!next) finished = true; // everybody is out
    }

    await tx.game.update({
      where: { id: gameId },
      data: finished
        ? { status: 'FINISHED', winnerId, finishedAt: new Date(), currentTurnMemberId: null, version: { increment: 1 } }
        : { currentTurnMemberId: next.id, version: { increment: 1 } },
    });
    if (finished) await tx.room.update({ where: { id: game.roomId }, data: { status: 'FINISHED' } });

    const winner = winnerId ? members.find((m) => m.playerId === winnerId) : null;
    return {
      roomCode: game.room.roomCode,
      guess, feedback, attemptNumber, solved, finished, winnerId,
      winnerName: winner?.player.username ?? null,
      answer: finished ? game.answerWord : null,
      nextPlayerId: next?.playerId ?? null,
    };
  }, TX);
}

// Host-only escape hatch so a disconnected player cannot stall the match forever.
export async function skipTurn({ playerId, gameId, isOnline }) {
  return prisma.$transaction(async (tx) => {
    await lockGame(tx, gameId);
    const game = await tx.game.findUnique({ where: { id: gameId }, include: { room: { include: { members: true } } } });
    if (!game || game.mode !== 'MULTI') throw new AppError(404, 'Game not found');
    if (game.status !== 'ACTIVE') throw new AppError(409, 'This game is already over');
    if (game.room.hostId !== playerId) throw new AppError(403, 'Only the host can skip a turn');

    const current = game.room.members.find((m) => m.id === game.currentTurnMemberId);
    if (!current) throw new AppError(409, 'No active turn');
    if (isOnline(game.room.roomCode, current.playerId)) throw new AppError(409, 'That player is still connected');

    const next = nextActiveMember(game.room.members, current.id);
    if (!next || next.id === current.id) throw new AppError(409, 'There is nobody else to skip to');

    await tx.game.update({ where: { id: gameId }, data: { currentTurnMemberId: next.id, version: { increment: 1 } } });
    return { roomCode: game.room.roomCode, currentTurnPlayerId: next.playerId, skippedPlayerId: current.playerId };
  }, TX);
}

// Called inside roomService.leaveRoom's transaction while the leaver's row still exists.
export async function settleAfterLeave(tx, room, leaver) {
  const running = await tx.game.findFirst({ where: { roomId: room.id, status: 'ACTIVE' } });
  if (!running) return;
  await lockGame(tx, running.id);
  const game = await tx.game.findUnique({ where: { id: running.id } });
  if (game.status !== 'ACTIVE' || game.currentTurnMemberId !== leaver.id) return;

  const marked = room.members.map((m) => (m.id === leaver.id ? { ...m, isEliminated: true } : m));
  const next = nextActiveMember(marked, leaver.id);
  if (next && next.id !== leaver.id) {
    await tx.game.update({ where: { id: game.id }, data: { currentTurnMemberId: next.id, version: { increment: 1 } } });
  } else {
    await tx.game.update({
      where: { id: game.id },
      data: { status: 'FINISHED', finishedAt: new Date(), currentTurnMemberId: null, version: { increment: 1 } },
    });
    await tx.room.update({ where: { id: room.id }, data: { status: 'FINISHED' } });
  }
}
