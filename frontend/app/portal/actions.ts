'use server';

import { checkLogin } from '../heiwa/store';
import { createHmac } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { destinations, portalCookie, portalToken, type PortalIdentity, type PortalModule } from './session';
import { authenticateServiceAccount, findServiceAccount, accountVersion } from '../servicio-tecnico/technician-accounts';
import { duration, sign, cookieName, serviceCookieName } from '../gestion-estados/session';

const moduleCookies: Partial<Record<PortalModule,string>> = {
  crm: 'crm_session', social: 'social_session', prospecting: 'prospecting_session',
  planning: 'prospecting_session', bi: 'bi_session', tickets: 'tickets_session', 'auto-ot': 'auto_ot_session',
};

const cookieSettings = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, maxAge: duration };

function clearCookie(jar: Awaited<ReturnType<typeof cookies>>, name: string, path = '/') {
  // Match the host-only login cookie. Next keeps only the last write per name.
  jar.set(name, '', { ...cookieSettings, path, maxAge: 0 });
}

function clearSessions(jar: Awaited<ReturnType<typeof cookies>>) {
  for (const name of [portalCookie, ...Object.values(moduleCookies)]) clearCookie(jar, name);
  clearCookie(jar, cookieName, '/gestion-estados');
  clearCookie(jar, serviceCookieName, '/servicio-tecnico');
}

export async function logoutPortal() {
  clearSessions(await cookies());
  redirect('/');
}

export async function loginPortal(form: FormData) {
  const raw = form.get('username');
  const password = form.get('password');
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 80 || typeof password !== 'string' || !password || password.length > 256) redirect('/?error=1');
  const username = raw.trim().toLowerCase();
  const jar = await cookies();
  const expires = Date.now() + duration * 1000;
  if(process.env.HEIWA_USERNAME && username===process.env.HEIWA_USERNAME.toLowerCase()){
    if(!await checkLogin(password)) redirect('/?error=1');
    const token=portalToken({username:process.env.HEIWA_USERNAME,modules:['heiwa'],expires});
    clearSessions(jar);
    jar.set(portalCookie,token,{...cookieSettings,path:'/'});
    redirect('/heiwa');
  }
  const account = findServiceAccount(username);
  if (account) {
    if (!await authenticateServiceAccount(account,password)) redirect('/?error=1');
    const signature = sign(`member:${account.username}:${expires}:${accountVersion(account)}`,'service');
    if (!signature) redirect('/?error=config');
    const token = portalToken({ username: account.username, modules: ['service'], technician: account.role === 'technician', expires });
    clearSessions(jar);
    jar.set(serviceCookieName,`member.${account.username}.${expires}.${signature}`,{...cookieSettings,path:'/servicio-tecnico'});
    jar.set(portalCookie,token,{...cookieSettings,path:'/'});
    redirect(account.role === 'admin' ? '/servicio-tecnico?vista=panel' : '/servicio-tecnico?vista=ordenes');
  }

  const secret = process.env.SERVICE_DELIVERY_SECRET;
  if (!secret || secret.length < 32) redirect('/?error=config');
  const body = JSON.stringify({ username, password });
  const time = String(Date.now());
  const signature = createHmac('sha256',secret).update('portal-login:' + time + ':').update(body).digest('hex');
  const response = await fetch((process.env.WORKFLOW_INTERNAL_API_URL || 'http://crm-api:4000') + '/api/portal-login', {
    method: 'POST', body, cache: 'no-store', signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json', 'x-portal-time': time, 'x-portal-signature': signature },
  }).catch(() => null);
  if (!response || response.status >= 500) redirect('/?error=config');
  if (!response.ok) redirect('/?error=1');
  const result: Omit<PortalIdentity,'expires'> & { tokens: Partial<Record<PortalModule,string>>; workflowVersion?: string } = await response.json();
  if(result.global && !result.modules.includes('heiwa')) result.modules.push('heiwa');
  const identity = { username: result.username, modules: result.modules, global: result.global, expires };
  const portal = portalToken(identity);
  const workflow = result.workflowVersion && sign(expires + ':' + result.workflowVersion);
  if (result.modules.includes('workflow') && !workflow) redirect('/?error=config');
  clearSessions(jar);
  for (const scope of result.modules) {
    const cookie = moduleCookies[scope];
    const token = result.tokens[scope] || (scope === 'planning' ? result.tokens.prospecting : undefined);
    if (cookie && token) jar.set(cookie,token,{...cookieSettings,path:'/'});
  }
  if (workflow) jar.set(cookieName,`${expires}.${result.workflowVersion}.${workflow}`,{...cookieSettings,path:'/gestion-estados'});
  jar.set(portalCookie,portal,{...cookieSettings,path:'/'});
  redirect(result.modules.length === 1 ? destinations[result.modules[0]] : '/');
}
