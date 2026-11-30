import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { guessBody } from '../utils/validation.js';
import { asyncHandler } from '../utils/errors.js';
import { startSolo, getGameState, getHistory, submitSoloGuess } from '../services/gameService.js';

const router = Router();
router.use(requireAuth);

const soloLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many games started. Please slow down.' },
});

router.post('/solo', soloLimiter, asyncHandler(async (req, res) => {
  res.status(201).json(await startSolo(req.player.id));
}));

router.get('/:gameId', asyncHandler(async (req, res) => {
  res.json(await getGameState(req.params.gameId, req.player.id));
}));

// Addition: solo guesses go over plain HTTP (multiplayer guesses use Socket.IO).
router.post('/:gameId/guess', validate(guessBody), asyncHandler(async (req, res) => {
  res.json(await submitSoloGuess({ playerId: req.player.id, gameId: req.params.gameId, rawGuess: req.body.guess }));
}));

router.get('/:gameId/history', asyncHandler(async (req, res) => {
  res.json(await getHistory(req.params.gameId, req.player.id));
}));

export default router;
