import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router, raw } from 'express';
import { createSessionToken, verifyCredentials } from '../services/auth.js';
import { recoveryStore } from '../services/account-store.js';

export const portalLoginRouter = Router();
const profiles = {
  juan: { primary: 'social', modules: ['crm', 'social', 'workflow'] },
  adrian: { primary: 'prospecting', modules: ['bi', 'prospecting', 'planning'] },
  inma: { primary: 'tickets', modules: ['tickets'] },
  info: { primary: 'auto-ot', modules: ['auto-ot'] },
};
const globalModules = ['crm','social','prospecting','planning','bi','tickets','auto-ot','service','workflow'];
const attempts = new Map();
const backendScopes = new Set(['crm','social','prospecting','bi','tickets','auto-ot']);
const portalCookies = [
  'davofrio_portal_session',
  'crm_session',
  'social_session',
  'prospecting_session',
  'bi_session',
  'tickets_session',
  'auto_ot_session',
  'technical_service_session',
  'workflow_demo_session',
];

function expiredCookieHeaders() {
  const domains = ['', 'Domain=crm.iadavofrio.com; ', 'Domain=.iadavofrio.com; '];
  return portalCookies.flatMap((name) => domains.map((domain) => `${name}=; ${domain}Path=/; Max-Age=0; SameSite=Lax`));
}

function globalPassword(password) {
  const [salt, hash] = (process.env.PORTAL_GLOBAL_PASSWORD_HASH || '').split(':');
  if (!/^[a-f0-9]{32}$/.test(salt || '') || !/^[a-f0-9]{64}$/.test(hash || '')) return false;
  return timingSafeEqual(scryptSync(password, Buffer.from(salt,'hex'), 32), Buffer.from(hash,'hex'));
}

portalLoginRouter.post('/', raw({ type: 'application/json', limit: '4kb' }), (req, res) => {
  res.set('Cache-Control', 'no-store');
  const secret = process.env.SERVICE_DELIVERY_SECRET;
  const received = req.get('x-portal-signature') || '';
  const time = req.get('x-portal-time') || '';
  if (!secret || secret.length < 32 || !Buffer.isBuffer(req.body) || !/^[a-f0-9]{64}$/.test(received) ||
    !/^\d{13}$/.test(time) || Math.abs(Date.now() - Number(time)) > 30000) return res.sendStatus(401);
  const expected = createHmac('sha256', secret).update('portal-login:' + time + ':').update(req.body).digest();
  if (!timingSafeEqual(expected, Buffer.from(received,'hex'))) return res.sendStatus(401);

  let credentials;
  try { credentials = JSON.parse(req.body.toString('utf8')); } catch { return res.sendStatus(400); }
  const { username, password } = credentials || {};
  if (typeof username !== 'string' || username.length > 80 || typeof password !== 'string' || password.length > 256) return res.sendStatus(400);
  const key = username.trim().toLowerCase();
  const global = !!process.env.PORTAL_GLOBAL_USERNAME && key === process.env.PORTAL_GLOBAL_USERNAME.toLowerCase();
  const profile = Object.hasOwn(profiles, key) ? profiles[key] : null;
  if (!global && !profile) return res.sendStatus(401);
  const now = Date.now();
  const previous = attempts.get(key);
  const attempt = previous?.until > now ? previous : { count: 0, until: now + 600000 };
  if (attempt.count >= 8) return res.sendStatus(429);
  const store = recoveryStore();
  const primaryUsername = profile ? store.get(profile.primary)?.username || key : key;
  const ok = global ? globalPassword(password)
    : verifyCredentials(primaryUsername, password, profile.primary)
      || (key === 'info' && verifyCredentials('info@davofrio.com',password,profile.primary));
  if (!ok) {
    attempt.count++;
    attempts.set(key, attempt);
    return res.sendStatus(401);
  }
  attempts.delete(key);
  const modules = global ? globalModules : profile.modules;
  // Each legacy API validates the username and version of its own account.
  const tokens = Object.fromEntries(modules.filter(scope => backendScopes.has(scope)).map(scope => {
    const moduleAccount = store.get(scope);
    return [scope, createSessionToken(moduleAccount?.username || key, scope)];
  }));
  const workflowVersion = modules.includes('workflow') ? store.get('workflow')?.version : undefined;
  if (modules.includes('workflow') && !workflowVersion) return res.sendStatus(503);
  return res.json({ username: global ? process.env.PORTAL_GLOBAL_USERNAME : key, modules, tokens, workflowVersion, global });
});

portalLoginRouter.get('/clear-sessions', (_req, res) => {
  res.setHeader('Set-Cookie', expiredCookieHeaders());
  res.setHeader('Cache-Control', 'no-store');
  res.type('html').send('<!doctype html><meta charset="utf-8"><title>Sesión limpiada</title><p>Sesión del CRM limpiada. Ya puedes volver al portal.</p><script>location.replace("/")</script>');
});
