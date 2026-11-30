import cookie from 'cookie';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { hashSession } from '../utils/tokens.js';

export const COOKIE_NAME = 'sid';

// Cross-site (Vercel -> Render) needs SameSite=None; Secure. Locally Lax over the Vite proxy is fine.
export const cookieOptions = {
  httpOnly: true,
  secure: config.isProd,
  sameSite: config.isProd ? 'none' : 'lax',
  maxAge: 30 * 24 * 60 * 60 * 1000,
  path: '/',
};

export async function findPlayerByToken(token) {
  if (!token || token.length > 100) return null;
  return prisma.player.findUnique({ where: { sessionTokenHash: hashSession(token) } });
}

export const playerFromCookieHeader = (header) => findPlayerByToken(cookie.parse(header || '')[COOKIE_NAME]);

export async function requireAuth(req, res, next) {
  try {
    const player = await findPlayerByToken(req.cookies?.[COOKIE_NAME]);
    if (!player) return res.status(401).json({ error: 'Not authenticated' });
    req.player = player;
    next();
  } catch (err) {
    next(err);
  }
}

// CSRF defence for cookie auth: state-changing requests must come from our own frontend.
export function originGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== config.frontendUrl) return res.status(403).json({ error: 'Origin not allowed' });
  next();
}
