import { Router } from 'express';
import {
  createSessionToken,
  expiredSessionCookie,
  getSession,
  sessionCookie,
  verifyCredentials,
} from '../services/auth.js';

export const authRouter = Router();
const attempts = new Map();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttempts = 5;

function clientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

authRouter.post('/login', (_req,res)=>res.status(410).json({error:'Usa el acceso único del portal.',loginUrl:'/'}));

authRouter.get('/session', (req, res) => {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Sesión no válida.' });
  return res.json({ data: { email: session.email } });
});

authRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie());
  return res.json({ ok: true });
});
