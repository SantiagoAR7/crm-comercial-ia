'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getServiceAccess, noticeBelongsToTechnician } from './service-access';
import { getNotice, saveExtraWork } from './service-store';

const base = '/servicio-tecnico';

export async function editExtraWork(form: FormData) {
  const access = await getServiceAccess();
  if (!access) redirect(base + '/login');
  const id = form.get('notice');
  const notice = typeof id === 'string' ? await getNotice(id) : null;
  if (!notice || notice.stage < 2) redirect(base);
  if (access.role === 'technician' && !noticeBelongsToTechnician(notice, access.account.technicianId)) redirect(base);
  const detail = base + '?aviso=' + notice.id;
  const extras = [...(notice.extraWork || [])];
  if (notice.billingReview?.state === 'linked' || form.get('extraRevision') !== (notice.visitRevision || '')) {
    redirect(detail + '&extra=estado#extras');
  }
  const extraId = form.get('extraId');
  if (!extraId) {
    const description = form.get('description');
    if (notice.stage !== 2 || !notice.appointment || typeof description !== 'string'
      || description.trim().length < 3 || description.length > 2000) redirect(detail + '&extra=datos#extras');
    extras.push({ id: randomUUID(), description: description.trim(), recordedAt: new Date().toISOString(), technician: notice.technician });
  } else {
    if (access.role !== 'admin') redirect(detail);
    const index = extras.findIndex(extra => extra.id === extraId);
    const raw = form.get('amount');
    const amount = typeof raw === 'string' && /^\d{1,7}(?:[.,]\d{1,2})?$/.test(raw.trim())
      ? Math.round(Number(raw.trim().replace(',', '.')) * 100) : 0;
    if (index < 0 || extras[index].mail || extras[index].decision || amount <= 0) redirect(detail + '&extra=datos#extras');
    extras[index] = { ...extras[index], amount };
  }

  if (!await saveExtraWork(notice, extras)) redirect(detail + '&extra=estado#extras');
  revalidatePath(base);
  redirect(detail + '&extra=guardado#extras');
}
