import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createRoomBody, joinRoomBody } from '../utils/validation.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { createRoom, joinRoom, leaveRoom, rotateInvite, inviteUrl } from '../services/roomService.js';

const router = Router();
router.use(requireAuth);

const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please slow down.' },
});

router.param('roomCode', (req, res, next, value) => {
  const code = String(value).toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return res.status(404).json({ error: 'Room not found' });
  req.roomCode = code;
  next();
});

router.post('/', strictLimiter, validate(createRoomBody), asyncHandler(async (req, res) => {
  const { room, inviteToken } = await createRoom(req.player.id, req.body.maxPlayers);
  res.status(201).json({
    roomCode: room.roomCode,
    inviteToken, // shown once; only its hash is stored
    inviteUrl: inviteUrl(room.roomCode, inviteToken),
  });
}));

router.get('/:roomCode', asyncHandler(async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { roomCode: req.roomCode },
    include: { host: { select: { username: true } }, members: { select: { playerId: true } } },
  });
  if (!room) throw new AppError(404, 'Room not found');
  res.json({
    roomCode: room.roomCode,
    status: room.status,
    maxPlayers: room.maxPlayers,
    memberCount: room.members.length,
    hostUsername: room.host.username,
    isMember: room.members.some((m) => m.playerId === req.player.id),
    isHost: room.hostId === req.player.id,
  });
}));

router.post('/:roomCode/join', strictLimiter, validate(joinRoomBody), asyncHandler(async (req, res) => {
  const result = await joinRoom(req.roomCode, req.player, req.body.inviteToken);
  if (result.joined) {
    const rt = req.app.get('realtime');
    rt.emitToRoom(req.roomCode, 'room:playerJoined', { playerId: req.player.id, username: req.player.username });
    await rt.broadcastState(req.roomCode);
  }
  res.json({ roomCode: req.roomCode, joined: result.joined });
}));

router.post('/:roomCode/leave', asyncHandler(async (req, res) => {
  const result = await leaveRoom(req.roomCode, req.player.id);
  const rt = req.app.get('realtime');
  rt.detachPlayer(req.roomCode, req.player.id);
  if (!result.roomDeleted) await rt.broadcastState(req.roomCode);
  res.json({ ok: true });
}));

// Addition: lets the host mint a fresh invite link (the old one stops working).
router.post('/:roomCode/invite', strictLimiter, asyncHandler(async (req, res) => {
  const inviteToken = await rotateInvite(req.roomCode, req.player.id);
  res.json({ inviteToken, inviteUrl: inviteUrl(req.roomCode, inviteToken) });
}));

export default router;
