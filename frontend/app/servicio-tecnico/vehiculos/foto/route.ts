import { getServiceAccess } from '../../service-access';
import { query } from '../../service-store';

export async function GET(request: Request) {
  const options = { headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } };
  if ((await getServiceAccess())?.role !== 'admin') return new Response(null, { ...options, status: 404 });
  const params = new URL(request.url).searchParams;
  const plate = params.get('matricula') || '';
  const week = params.get('semana') || '';
  if (!/^[A-Z0-9-]{3,15}$/.test(plate) || !/^\d{4}-\d{2}-\d{2}$/.test(week)) return new Response(null, { ...options, status: 404 });
  const [reading] = await query<{ photo: string }>('service_vehicle_readings', {
    plate: 'eq.' + plate, week: 'eq.' + week, select: 'photo', limit: '1',
  });
  if (!reading) return new Response(null, { ...options, status: 404 });
  return new Response(new Uint8Array(Buffer.from(reading.photo, 'base64')), {
    headers: { ...options.headers, 'Content-Type': 'image/jpeg' },
  });
}
