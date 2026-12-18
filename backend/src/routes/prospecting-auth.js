import { Router } from 'express';
import {
  createSessionToken,
  expiredSessionCookie,
  getSession,
  prospectingSessionCookieName,
  sessionCookie,
  verifyCredentials,
} from '../services/auth.js';

export const prospectingAuthRouter = Router();
const attempts = new Map();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttempts = 5;

function clientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

prospectingAuthRouter.post('/login', (_req,res)=>res.status(410).json({error:'Usa el acceso único del portal.',loginUrl:'/'}));

prospectingAuthRouter.get('/session', (req, res) => {
  const session = getSession(req, prospectingSessionCookieName, 'prospecting');
  if (!session) return res.status(401).json({ error: 'Sesión de prospección no válida.' });
  return res.json({ data: { username: session.email, access: 'prospecting' } });
});

prospectingAuthRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie(prospectingSessionCookieName));
  return res.json({ ok: true });
});
