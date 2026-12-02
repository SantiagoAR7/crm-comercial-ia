'use server';

import { redirect } from 'next/navigation';
import { getExtraResponse } from '../service-quote-link';
import { quoteDeliveryInProgress } from '../service-coverage';
import { saveExtraWork } from '../service-store';

const base = '/servicio-tecnico/responder-extra';

export async function respondToExtra(form: FormData) {
  const token = form.get('token');
  if (typeof token !== 'string') redirect(base);
  const data = await getExtraResponse(token);
  if (!data) redirect(base);
  const path = base + '?t=' + encodeURIComponent(token);
  const { notice, extra, recipient } = data;
  if (extra.decision || notice.billingReview?.state === 'linked') redirect(path);
  if (quoteDeliveryInProgress(extra.mail)) redirect(path + '&r=espera');
  const outcome = form.get('outcome');
  if (outcome !== 'accepted' && outcome !== 'rejected') redirect(path);
  const decision = { outcome, recipient, at: new Date().toISOString() } as const;
  const extras = (notice.extraWork || []).map(item => item.id === extra.id ? { ...item, decision } : item);
  if (!await saveExtraWork(notice, extras, outcome === 'accepted')) redirect(path + '&r=espera');
  redirect(path);
}
