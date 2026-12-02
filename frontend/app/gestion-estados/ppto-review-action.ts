'use server';

import { revalidatePath } from 'next/cache';
import { workflowRpc } from './expediente-store';

export async function resolvePptoReview(_: string, form: FormData) {
  const orderId = String(form.get('orderId') ?? '').trim();
  const actor = String(form.get('actor') ?? '').trim();
  const decision = String(form.get('decision') ?? '');
  if (!orderId || orderId.length > 100 || !actor || actor.length > 100 ||
      !['accept', 'reject', 'close'].includes(decision)) {
    return 'Completa el nombre y selecciona una decisión.';
  }

  try {
    const saved = await workflowRpc<boolean>('ppto_test_resolve', {
      p_ot: orderId, p_decision: decision, p_actor: actor,
    });
    revalidatePath('/gestion-estados');
    return saved ? 'Decisión guardada.' : 'La orden ya no tiene una revisión pendiente.';
  } catch {
    return 'No se pudo guardar la decisión. Vuelve a intentarlo.';
  }
}
