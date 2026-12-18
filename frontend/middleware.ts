import { NextRequest, NextResponse } from 'next/server';
import { legacyLogins, moduleCookies, modulePaths, pathScope, verifyPortal } from './lib/portal-policy';
const portalCookie='davofrio_portal_session';

function clearCookie(response: NextResponse, name: string, path = '/', hostname?: string) {
  const base = `${name}=; Path=${path}; Max-Age=0`;
  response.headers.append('Set-Cookie', base);
  for (const domain of [hostname, '.iadavofrio.com']) {
    if (domain && domain.includes('.')) response.headers.append('Set-Cookie', `${base}; Domain=${domain}`);
  }
}

export async function middleware(request:NextRequest){
  const path=request.nextUrl.pathname.replace(/\/$/,'')||'/';
  if(['/','/recuperar-acceso','/proximos-pasos.html','/confirmar-proyecto','/confirmar-proyecto/correo','/servicio-tecnico/responder-presupuesto','/servicio-tecnico/responder-extra'].includes(path))return NextResponse.next();
  const scope=pathScope(path);
  if(Object.hasOwn(legacyLogins,path)){
    const response=NextResponse.redirect(new URL('/',request.url));
    clearCookie(response, moduleCookies[legacyLogins[path]], '/', request.nextUrl.hostname);
    return response;
  }
  const identity=await verifyPortal(request.cookies.get(portalCookie)?.value,process.env.WORKFLOW_SESSION_SECRET);
  const reset=()=>{
    const response=NextResponse.redirect(new URL('/',request.url));
    for(const name of [portalCookie,moduleCookies[scope]])clearCookie(response,name,'/',request.nextUrl.hostname);
    if(scope==='service')clearCookie(response,moduleCookies.service,'/servicio-tecnico',request.nextUrl.hostname);
    if(scope==='workflow')clearCookie(response,moduleCookies.workflow,'/gestion-estados',request.nextUrl.hostname);
    return response;
  };
  if(!identity)return reset();
  const adrianPlanningAccess=scope==='planning'&&identity.username.toLowerCase()==='adrian'&&identity.modules.includes('prospecting');
  if(!identity.modules.includes(scope)&&!adrianPlanningAccess)return NextResponse.redirect(new URL('/',request.url));
  if(!(scope==='service'&&identity.global)&&!request.cookies.get(moduleCookies[scope])?.value)return reset();
  if(path==='/prospeccion-ia')return NextResponse.redirect(new URL('/prospeccion',request.url));
  return NextResponse.next();
}
export const config={matcher:['/((?!api|email-propuesta/|email-plantillas/|_next/static|_next/image|icon.png|favicon.ico).*)']};
