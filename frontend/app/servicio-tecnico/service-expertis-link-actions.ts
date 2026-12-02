'use server';

import { redirect } from 'next/navigation';
import { getServiceAccess } from './service-access';
import { getNotice, query } from './service-store';
import { lookupExpertis } from './service-expertis-client';

const base = '/servicio-tecnico';

export async function linkExpertisOrder(form: FormData) {
  if ((await getServiceAccess())?.role !== 'admin') redirect(base + '/login');
  const noticeId = form.get('notice');
  const number = form.get('order');
  const notice = typeof noticeId === 'string' && noticeId.length === 36 ? await getNotice(noticeId) : null;
  if (!notice) redirect(base);
  const path = base + '?aviso=' + notice.id;
  const result = typeof number === 'string' && number.length <= 40 ? await lookupExpertis(number.trim()) : null;
  if (!result?.work) redirect(path + '&enlaceOT=consulta#expertis');
  const { id, number: canonical } = result.work.order;
  const rows = await query('service_expertis_links', { on_conflict: 'notice_id' }, {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify({ notice_id: notice.id, expertis_id: id, order_number: canonical }),
  }).catch(() => []);
  redirect(path + (rows.length ? '&enlaceOT=guardado#expertis' : '&enlaceOT=conflicto#expertis'));
}
