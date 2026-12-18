import { Router } from 'express';
import {
  createSessionToken,
  expiredSessionCookie,
  getSession,
  ticketsSessionCookieName,
  sessionCookie,
  verifyCredentials,
} from '../services/auth.js';

export const ticketsAuthRouter = Router();
const attempts = new Map();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttempts = 5;

function clientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

ticketsAuthRouter.post('/login', (_req,res)=>res.status(410).json({error:'Usa el acceso único del portal.',loginUrl:'/'}));

ticketsAuthRouter.get('/session', (req, res) => {
  const session = getSession(req, ticketsSessionCookieName, 'tickets');
  if (!session) return res.status(401).json({ error: 'Sesión de facturas no válida.' });
  return res.json({ data: { username: session.email, access: 'tickets' } });
});

ticketsAuthRouter.post('/logout', (_req, res) => {
  res.setHeader('Set-Cookie', expiredSessionCookie(ticketsSessionCookieName));
  return res.json({ ok: true });
});
