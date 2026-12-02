'use client';

import { useActionState } from 'react';
import { resolvePptoReview } from './ppto-review-action';

export default function PptoReview({ orderId }: { orderId: string }) {
  const [message, action, pending] = useActionState(resolvePptoReview, '');
  return <form action={action} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
    <input type="hidden" name="orderId" value={orderId} />
    <label className="grid gap-1 text-sm font-medium">
      Nombre de quien resuelve
      <input name="actor" required maxLength={100} className="rounded-md border border-slate-300 bg-white px-3 py-2" />
    </label>
    <label className="grid gap-1 text-sm font-medium">
      Decisión
      <select name="decision" required defaultValue="" className="rounded-md border border-slate-300 bg-white px-3 py-2">
        <option value="" disabled>Selecciona una decisión</option>
        <option value="accept">Confirmar aceptación</option>
        <option value="reject">Registrar rechazo</option>
        <option value="close">Cerrar revisión sin cambiar el estado</option>
      </select>
    </label>
    <button disabled={pending} className="rounded-md bg-blue-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
      {pending ? 'Guardando…' : 'Guardar decisión'}
    </button>
    {message && <p role="status" className="w-full text-sm">{message}</p>}
  </form>;
}
