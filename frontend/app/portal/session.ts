import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const portalCookie = 'davofrio_portal_session';
export const destinations = {
  heiwa: '/heiwa', crm: '/crm', social: '/redes', prospecting: '/prospeccion', bi: '/bi', tickets: '/facturas',
  planning: '/planificacion', 'auto-ot': '/ot-auto', service: '/servicio-tecnico', workflow: '/gestion-estados',
} as const;

export type PortalModule = keyof typeof destinations;
export type PortalIdentity = { username: string; modules: PortalModule[]; global?: boolean; technician?: boolean; expires: number };

function sign(payload: string) {
  const secret = process.env.WORKFLOW_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  return createHmac('sha256',secret).update('portal-identity:' + payload).digest('hex');
}

export function portalToken(identity: PortalIdentity) {
  const payload = Buffer.from(JSON.stringify(identity)).toString('base64url');
  const digest = sign(payload);
  if (!digest) throw new Error('Sesión corporativa sin configurar');
  return payload + '.' + digest;
}

export async function portalIdentity(): Promise<PortalIdentity | null> {
  const value = (await cookies()).get(portalCookie)?.value;
  if (!value || value.length > 2000) return null;
  const [payload,digest,extra] = value.split('.');
  if (extra || !/^[a-f0-9]{64}$/.test(digest || '')) return null;
  const expected = sign(payload);
  if (!expected || !timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(digest,'hex'))) return null;
  try {
    const identity: PortalIdentity = JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    return identity.expires > Date.now() && Array.isArray(identity.modules) &&
      identity.modules.every(scope => Object.hasOwn(destinations,scope)) ? identity : null;
  } catch { return null; }
}
