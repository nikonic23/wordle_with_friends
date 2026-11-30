import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

// Row locks used inside interactive transactions so concurrent actions are serialised.
export const lockRoom = (tx, roomCode) =>
  tx.$queryRaw`SELECT id FROM "Room" WHERE "roomCode" = ${roomCode} FOR UPDATE`;
export const lockGame = (tx, gameId) =>
  tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
