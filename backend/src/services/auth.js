import { recoveryStore } from './account-store.js';
import {
  createHmac,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

export const socialSessionCookieName = 'social_session';
export const ticketsSessionCookieName = 'tickets_session';
export const sessionCookieName = 'crm_session';
export const biSessionCookieName = 'bi_session';
export const prospectingSessionCookieName = 'prospecting_session';
const sessionDurationSeconds = 8 * 60 * 60;

function parseCookies(header = '') {
  return Object.fromEntries(
    String(header)
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separator = part.indexOf('=');
        if (separator < 0) return [part, ''];
        return [part.slice(0, separator), decodeURIComponent(part.slice(separator + 1))];
      }),
  );
}

function sign(value, access = 'crm') {
  const secret = access === 'auto-ot' ? process.env.AUTO_OT_SESSION_SECRET : access === 'social' ? process.env.SOCIAL_SESSION_SECRET : access === 'tickets' ? process.env.TICKETS_SESSION_SECRET : process.env.CRM_SESSION_SECRET;
  if (!secret) throw new Error('El secreto de sesión no está configurado.');
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function createSessionToken(email, access = 'crm') {
  const payload = Buffer.from(JSON.stringify({
    email,
    access,
    ver: recoveryStore().get(access)?.version,
    exp: Math.floor(Date.now() / 1000) + sessionDurationSeconds,
  })).toString('base64url');

  return `${payload}.${sign(payload, access)}`;
}

export function verifySessionToken(token, expectedAccess = 'crm') {
  if (!token || !token.includes('.')) return null;
  const [payload, signature] = token.split('.', 2);
  const expected = sign(payload, expectedAccess);
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.email || Number(decoded.exp) <= Math.floor(Date.now() / 1000)) return null;
    const current = recoveryStore().get(expectedAccess);
    if (current && (String(decoded.email).toLowerCase() !== current.username.toLowerCase() || (decoded.ver ? decoded.ver !== current.version : current.changed))) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function getSession(req, cookieName = sessionCookieName, expectedAccess = 'crm') {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySessionToken(cookies[cookieName], expectedAccess);
  if (!session || session.access !== expectedAccess) return null;
  return session;
}

export function verifyCredentials(email, password, profile = 'crm') {
  return recoveryStore().verify(profile, email, password);
}

export function sessionCookie(token, cookieName = sessionCookieName) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName}=${encodeURIComponent(token)}; HttpOnly${secure}; SameSite=Strict; Path=/; Max-Age=${sessionDurationSeconds}`;
}

export function expiredSessionCookie(cookieName = sessionCookieName) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName}=; HttpOnly${secure}; SameSite=Strict; Path=/; Max-Age=0`;
}

export function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Autenticación requerida.' });
  req.crmUser = session;
  return next();
}

export function requireBiAuth(req, res, next) {
  const session = getSession(req, biSessionCookieName, 'bi');
  if (!session) return res.status(401).json({ error: 'Autenticación BI requerida.' });
  req.biUser = session;
  return next();
}

export function requireProspectingAuth(req, res, next) {
  const session = getSession(req, prospectingSessionCookieName, 'prospecting');
  if (!session) return res.status(401).json({ error: 'Autenticación de prospección requerida.' });
  req.prospectingUser = session;
  return next();
}

export function requireTicketsAuth(req, res, next) {
  const session = getSession(req, ticketsSessionCookieName, 'tickets');
  if (!session) return res.status(401).json({ error: 'Inicia sesión en Facturas y tickets.' });
  req.ticketsUser = session;
  return next();
}

export function requireSocialAuth(req, res, next) {
  const session = getSession(req, socialSessionCookieName, 'social');
  if (!session) return res.status(401).json({ error: 'Inicia sesión en Redes sociales.' });
  req.socialUser = session;
  return next();
}
