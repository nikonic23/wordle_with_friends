import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { COOKIE_NAME, cookieOptions, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { usernameBody } from '../utils/validation.js';
import { newToken, hashSession } from '../utils/tokens.js';
import { asyncHandler } from '../utils/errors.js';

const router = Router();
const dto = (p) => ({ id: p.id, username: p.username });

const guestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many guest accounts created from this network. Try again later.' },
});

router.post('/guest', guestLimiter, validate(usernameBody), asyncHandler(async (req, res) => {
  const token = newToken(32);
  const player = await prisma.player.create({
    data: { username: req.body.username, sessionTokenHash: hashSession(token) }, // only the hash is stored
  });
  res.cookie(COOKIE_NAME, token, cookieOptions);
  res.status(201).json({ player: dto(player) });
}));

router.get('/me', requireAuth, (req, res) => res.json({ player: dto(req.player) }));

router.patch('/me', requireAuth, validate(usernameBody), asyncHandler(async (req, res) => {
  const player = await prisma.player.update({ where: { id: req.player.id }, data: { username: req.body.username } });
  res.json({ player: dto(player) });
}));

export default router;
