import { Router } from 'express';
import {
  biSessionCookieName,
  createSessionToken,
  expiredSessionCookie,
  getSession,
  sessionCookie,
  verifyCredentials,
} from '../services/auth.js';

export const biAuthRouter = Router();
const attempts = new Map();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttempts = 5;

function clientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

biAuthRouter.post('/login', (_req,res)=>res.status(410).json({error:'Usa el acceso único del portal.',loginUrl:'/'}));

biAuthRouter.get('/session', (req, res) => {
  const session = getSession(req, biSessionCookieName, 'bi');
  if (!session) return res.status(401).json({ error: 'Sesión BI no válida.' });
  return res.json({ data: { username: session.email, access: 'bi' } });
});

biAuthRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie(biSessionCookieName));
  return res.json({ ok: true });
});
