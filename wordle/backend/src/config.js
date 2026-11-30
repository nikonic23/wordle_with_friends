import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const isProd = process.env.NODE_ENV === 'production';

function need(key, devFallback) {
  const value = process.env[key];
  if (value) return value;
  if (isProd) throw new Error(`Missing required environment variable: ${key}`);
  return devFallback;
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  frontendUrl: (process.env.FRONTEND_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/$/, ''),
  sessionSecret: need('SESSION_SECRET', 'dev-session-secret'),
  inviteSecret: need('INVITE_SECRET', 'dev-invite-secret'),
  strictDictionary: process.env.STRICT_DICTIONARY === 'true',
};
