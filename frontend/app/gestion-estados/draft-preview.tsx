'use client';

import { useState } from 'react';
import { runDraftPreview } from './board-actions';
import type { Department } from './expediente-store';

const display = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Madrid',
});

export default function DraftPreview({ department, stage, titleFor }: {
  department: Department; stage: string; titleFor: (template: string) => string;
}) {
  const [entry, setEntry] = useState('');
  const [preview, setPreview] = useState<{ template: string; scheduledAt: string; repeatDays: number | null }[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function run(queue: boolean) {
    if (!entry || busy) return;
    setBusy(true);
    setMessage('');
    const expected = queue ? preview?.[0]?.scheduledAt : undefined;
    const result = await runDraftPreview(department, stage, entry, expected).catch(() => null);
    setBusy(false);
    if (Array.isArray(result)) setPreview(result);
    else if (result === true) setMessage('Prueba programada. Puedes seguir el resultado en el historial del expediente.');
    else setMessage(queue ? 'No se pudo programar. Vuelve a calcular el calendario si cambió el borrador y comprueba si ya hay una prueba pendiente.' : 'No se pudo calcular el calendario.');
  }

  return <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
    <h4 className="font-bold text-blue-950">Probar borrador guardado</h4>
    <label className="block font-medium">Entrada al estado (hora peninsular española)
      <input type="datetime-local" required value={entry} onChange={event => {
        setEntry(event.target.value);
        setPreview(undefined);
        setMessage('');
      }} className="mt-1 block max-w-full rounded-lg border border-slate-300 p-2" />
    </label>
    <button type="button" disabled={!entry || busy} onClick={() => void run(false)}
      className="rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-950 disabled:opacity-50">Ver calendario</button>
    {preview?.length === 0 && <p>El borrador guardado no incluye correos.</p>}
    {!!preview?.length && <ul className="divide-y divide-slate-200">
      {preview.map(email => <li key={email.template} className="py-2">
        <p className="font-semibold">{titleFor(email.template)}</p>
        <time dateTime={email.scheduledAt}>{display.format(new Date(email.scheduledAt))}</time>
        {email.repeatDays && <p>Se repite cada {email.repeatDays} días mientras siga en este estado.</p>}
      </li>)}
    </ul>}
    {department === 'comercial' && stage === 'accepted' && !!preview?.length && <>
      <p className="text-slate-600">La prueba es de un solo envío a transformaciondigital@davofrio.com.</p>
      <button type="button" disabled={busy} onClick={() => void run(true)}
        className="rounded-lg bg-blue-950 px-3 py-2 font-semibold text-white disabled:opacity-50">Programar prueba</button>
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}
