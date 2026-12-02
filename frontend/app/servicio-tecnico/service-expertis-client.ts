import { createHmac } from 'node:crypto';

type Work = {
  order: { id: number; number: string; status: string; closedOn?: string };
  labor: { operator: string; date: string; start: string; end: string; time: number | null; unit: number | null; note: string }[];
  materials: { article: string; description: string; quantity: number; warehouse: string; lot: string }[];
  expenses: { description: string; date: string; amount: number | null }[];
  limited: boolean;
  internalNote?: string;
};

export async function lookupExpertis(number: string): Promise<{ work?: Work; error?: string }> {
  if (!/^[A-Z0-9][A-Z0-9 /._-]{0,39}$/i.test(number)) return { error: 'Introduce un número de OT válido.' };
  const secret = process.env.SERVICE_DELIVERY_SECRET;
  if (!secret || secret.length < 32) return { error: 'La consulta de Expertis aún no está configurada.' };
  const time = String(Date.now());
  const signature = createHmac('sha256', secret).update('davofrio:expertis-work:' + time + ':' + number).digest('hex');
  const url = new URL('/api/service-expertis/parte', process.env.WORKFLOW_INTERNAL_API_URL || 'http://crm-api:4000');
  url.searchParams.set('ot', number);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000),
      headers: { 'x-service-time': time, 'x-service-signature': signature } });
    if (response.status === 404) return { error: 'No se encontró esa OT en Expertis.' };
    if (response.status === 409) return { error: 'Expertis devolvió más de una OT con ese número.' };
    if (response.ok) return { work: await response.json() as Work };
  } catch {}
  return { error: 'Expertis no está disponible en este momento. Vuelve a intentarlo.' };
}
