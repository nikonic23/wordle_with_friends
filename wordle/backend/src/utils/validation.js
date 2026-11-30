import { z } from 'zod';

export const username = z
  .string({ required_error: 'Username is required' })
  .trim()
  .min(2, 'Username must be at least 2 characters')
  .max(20, 'Username must be 20 characters or fewer')
  .regex(/^[\p{L}\p{N}_\- ]+$/u, 'Use letters, numbers, spaces, - and _ only');

export const usernameBody = z.object({ username });
export const roomCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/, 'Invalid room code');
export const createRoomBody = z.object({ maxPlayers: z.number().int().min(2).max(6).default(6) });
export const joinRoomBody = z.object({ inviteToken: z.string().trim().max(100).optional() });
export const guessBody = z.object({ guess: z.string().max(10, 'Guess must be 5 letters') });
export const chatText = z.string().trim().min(1, 'Message is empty').max(300, 'Message is too long');
export const idSchema = z.string().trim().min(1).max(64);
