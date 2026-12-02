import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { clientConfirmation } from '../../gestion-estados/client-confirmation';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('t') ?? '';
  const status = await clientConfirmation('status', token);
  if (status !== 'ready' && status !== 'registered') return new Response('Enlace de prueba no disponible.', { status: 404 });

  const source = await readFile(join(process.cwd(), 'public', 'email-plantillas', 'email-005.html'), 'utf8');
  const button = /href="mailto:info@davofrio\.com"([^>]*>Confirmar mi proyecto<\/a>)/;
  if (!button.test(source)) return new Response('Plantilla no disponible.', { status: 503 });
  const html = source
    .replace(button, `href="/confirmar-proyecto?t=${token}"$1`)
    .replace('src="logo-davofrio.png"', 'src="/email-plantillas/logo-davofrio.png"');
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  } });
}
