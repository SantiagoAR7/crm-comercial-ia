'use client';

import { useState } from 'react';
import { publishBoardRule } from './board-actions';
import type { PublishedRule, StageSettings } from './board-settings';
import type { Department } from './expediente-store';

const format = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Madrid',
});

function matches(a: StageSettings, b: StageSettings) {
  return a.note === b.note && a.draft.length === b.draft.length && a.draft.every((x, i) => {
    const y = b.draft[i];
    return x.template === y.template && x.days === y.days && x.months === y.months &&
      x.time === y.time && x.repeat === y.repeat && x.enabled === y.enabled;
  });
}

export default function RulePublication({ department, stage, draft, published, onPublished }: {
  department: Department; stage: string; draft: StageSettings; published?: PublishedRule; onPublished: (rule: PublishedRule) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);
  const current = published && matches(published.snapshot, draft);

  return <section aria-labelledby="publish-rule-title" className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
    <h4 id="publish-rule-title" className="font-bold text-blue-950">Publicación de la regla</h4>
    {published ? <p>
      <strong>Versión {published.version}</strong> · {format.format(new Date(published.published_at))} (hora peninsular)
      {!current && ' · Hay cambios en el borrador.'}
    </p> : <p>Este estado todavía no tiene una versión publicada.</p>}
    <p className="text-slate-600">Publicar guarda la versión aprobada. Los envíos a clientes siguen desactivados.</p>
    {!current && (confirming ? <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={async () => {
        setBusy(true);
        setError(false);
        const result = await publishBoardRule(department, stage, draft).catch(() => null);
        setBusy(false);
        if (result) {
          onPublished(result);
          setConfirming(false);
        } else setError(true);
      }} className="rounded-lg bg-blue-950 px-3 py-2 font-semibold text-white disabled:opacity-50">
        {busy ? 'Publicando…' : 'Confirmar publicación'}
      </button>
      <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="px-3 py-2">Cancelar</button>
    </div> : <button type="button" onClick={() => setConfirming(true)}
      className="rounded-lg border border-blue-200 bg-white px-3 py-2 font-semibold text-blue-950">Publicar borrador guardado</button>)}
    {error && <p role="alert" className="text-red-800">No se pudo publicar. Recarga el tablero y revisa si el borrador cambió.</p>}
  </section>;
}
