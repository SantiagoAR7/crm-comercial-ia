'use server';

import { redirect } from 'next/navigation';
import { clientConfirmation } from '../gestion-estados/client-confirmation';

export async function submitProjectConfirmation(form: FormData) {
  const token = String(form.get('token') ?? '');
  const result = await clientConfirmation('submit', token);
  if (result === 'unavailable') redirect(`/confirmar-proyecto?t=${encodeURIComponent(token)}&error=1`);
  redirect(`/confirmar-proyecto?t=${encodeURIComponent(token)}`);
}
