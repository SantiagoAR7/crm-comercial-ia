'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logoutPortal } from '@/app/portal/actions';

export function PortalControls({ canSwitch }: { canSwitch: boolean }) {
  const pathname = usePathname();

  // Estos módulos incorporan estas acciones dentro de su propio menú corporativo.
  if (
    pathname === '/' || /^\/(heiwa|servicio-tecnico|gestion-estados|ot-auto|redes|crm|campanas|configuracion|contactos|ia-comercial|instalaciones|oportunidades)(\/|$)/.test(pathname)
    || pathname === '/bi' || pathname.startsWith('/bi/')
    || pathname === '/facturas' || pathname.startsWith('/facturas/')
    || pathname === '/prospeccion' || pathname.startsWith('/prospeccion/')
    || pathname === '/prospeccion-ia' || pathname.startsWith('/prospeccion-ia/')
    || pathname === '/planificacion' || pathname.startsWith('/planificacion/')
  ) return null;

  return (
    <div className="flex flex-wrap items-center justify-end gap-4 border-b bg-white px-4 py-2 text-sm font-semibold text-blue-950">
      {canSwitch && <Link href="/" className="underline">Cambiar de módulo</Link>}
      <form action={logoutPortal}><button className="underline">Cerrar sesión del portal</button></form>
    </div>
  );
}
