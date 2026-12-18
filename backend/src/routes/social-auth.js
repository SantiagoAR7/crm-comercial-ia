import { Router } from 'express';
import {
  createSessionToken,
  expiredSessionCookie,
  getSession,
  socialSessionCookieName,
  sessionCookie,
  verifyCredentials,
} from '../services/auth.js';

export const socialAuthRouter = Router();
const attempts = new Map();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttempts = 5;

function clientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

socialAuthRouter.post('/login', (_req,res)=>res.status(410).json({error:'Usa el acceso único del portal.',loginUrl:'/'}));

socialAuthRouter.get('/session', (req, res) => {
  const session = getSession(req, socialSessionCookieName, 'social');
  if (!session) return res.status(401).json({ error: 'Sesión de redes sociales no válida.' });
  return res.json({ data: { username: session.email, access: 'social' } });
});

socialAuthRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie(socialSessionCookieName));
  return res.json({ ok: true });
});
