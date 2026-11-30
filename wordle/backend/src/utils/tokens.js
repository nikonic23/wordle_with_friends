import crypto from 'node:crypto';
import { config } from '../config.js';

export const newToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

const hmac = (secret, value) => crypto.createHmac('sha256', secret).update(value).digest('hex');
export const hashSession = (token) => hmac(config.sessionSecret, token);
export const hashInvite = (token) => hmac(config.inviteSecret, token);

export function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// No 0/O/1/I so codes are easy to read out loud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newRoomCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
