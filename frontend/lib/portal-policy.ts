export const modulePaths = {
  heiwa: '/heiwa', crm: '/crm', social: '/redes', prospecting: '/prospeccion', bi: '/bi', tickets: '/facturas',
  planning: '/planificacion', 'auto-ot': '/ot-auto', service: '/servicio-tecnico', workflow: '/gestion-estados',
} as const;
export type Scope = keyof typeof modulePaths;
export type Identity = { username: string; modules: Scope[]; technician?: boolean; global?: boolean; expires: number };
export const moduleCookies: Record<Scope,string> = {
  heiwa:'davofrio_portal_session',crm:'crm_session',social:'social_session',prospecting:'prospecting_session',bi:'bi_session',
  tickets:'tickets_session',planning:'prospecting_session','auto-ot':'auto_ot_session',service:'technical_service_session',workflow:'workflow_demo_session',
};
export const legacyLogins: Record<string,Scope> = {
  '/login':'crm','/bi-login':'bi','/prospeccion-login':'prospecting','/redes/login':'social',
  '/facturas/login':'tickets','/ot-auto/login':'auto-ot','/servicio-tecnico/login':'service','/gestion-estados/login':'workflow',
};
export function pathScope(path:string):Scope {
  for(const scope of ['heiwa','service','workflow','auto-ot','tickets','social','planning','prospecting','bi'] as const){
    const base=modulePaths[scope];if(path===base||path.startsWith(base+'/'))return scope;
  }
  if(path==='/prospeccion-ia')return 'prospecting';
  return 'crm';
}
export async function verifyPortal(value:string|undefined,secret:string|undefined,now=Date.now()):Promise<Identity|null>{
  if(!value||value.length>2000||!secret||secret.length<32)return null;
  const [payload,digest,extra]=value.split('.');
  if(extra||!/^[a-f0-9]{64}$/.test(digest||''))return null;
  try{
    const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const bytes=Uint8Array.from(digest.match(/../g)!,x=>parseInt(x,16));
    if(!await crypto.subtle.verify('HMAC',key,bytes,encoder.encode('portal-identity:'+payload)))return null;
    const binary=atob(payload.replace(/-/g,'+').replace(/_/g,'/'));
    const identity:Identity=JSON.parse(new TextDecoder().decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));
    return typeof identity.username==='string'&&Number.isFinite(identity.expires)&&identity.expires>now&&Array.isArray(identity.modules)&&identity.modules.length>0&&identity.modules.every(s=>Object.hasOwn(modulePaths,s))?identity:null;
  }catch{return null;}
}
