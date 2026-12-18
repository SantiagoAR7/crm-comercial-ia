import { ModuleAccess } from '@/components/module-menu';
import { portalIdentity } from './portal/session';
import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { PortalControls } from '@/components/portal-controls';

export const metadata: Metadata = {
  title: 'Davofrio CRM',
  description: 'CRM comercial y campañas automatizadas de Davofrio',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const portal = await portalIdentity();
  return (
    <html lang="es">
      <body>
        {portal && <PortalControls canSwitch={portal.modules.length > 1} />}
        <ModuleAccess canSwitch={Boolean(portal && portal.modules.length > 1)}>
          <AppShell>{children}</AppShell>
        </ModuleAccess>
      </body>
    </html>
  );
}
