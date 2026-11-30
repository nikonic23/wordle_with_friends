import http from 'node:http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { prisma } from './db.js';
import { originGuard } from './middleware/auth.js';
import { AppError } from './utils/errors.js';
import playersRouter from './routes/players.js';
import roomsRouter from './routes/rooms.js';
import gamesRouter from './routes/games.js';
import { initSockets } from './sockets/index.js';

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy; needed for rate limits and secure cookies

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(originGuard);
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true })); // addition: handy for Render health checks

app.use('/api/players', playersRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/games', gamesRouter);

// Serve the built React app from the same server (one URL for everything).
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api|socket\.io).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = http.createServer(app);
app.set('realtime', initSockets(server));

server.listen(config.port, () => {
  console.log(`Wordle API listening on :${config.port} (${config.isProd ? 'production' : 'development'})`);
});

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
