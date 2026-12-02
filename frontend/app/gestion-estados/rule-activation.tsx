'use client';

import { useState } from 'react';
import { setBoardActivation } from './board-actions';
import type { PublishedRule, StageActivation } from './board-settings';
import type { Department } from './expediente-store';

export default function RuleActivation({ department, stage, ready, published, activation, update }: {
  department: Department;
  stage: string;
  ready: boolean;
  published?: PublishedRule;
  activation?: StageActivation;
  update: (result: StageActivation) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const active = activation?.active === true;
  const hasEmail = published?.snapshot.draft.some(item => item.enabled);
  const canToggle = Boolean(published && (active || (ready && hasEmail)));
  return <section className="mt-5 space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
    <h4 className="font-bold text-blue-950">Envíos a clientes</h4>
    <p className="font-semibold" role="status">{active ? `Activos · versión ${activation.version}` : 'Desactivados'}</p>
    {!active && <p className="text-slate-600">{!ready ? 'Pendiente conectar y validar la entrada de expedientes reales de este departamento.' :
      !published ? 'Publica una versión para preparar la activación.' :
      !hasEmail ? 'La versión publicada no tiene correos incluidos.' : `Versión ${published.version} disponible para activar.`}</p>}
    {canToggle && (confirming ? <div className="space-y-2">
      <p>{active ? 'Se cancelarán los correos pendientes para clientes de este estado.' :
        'Se programarán los correos incluidos para futuras entradas en este estado.'}</p>
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={async () => {
          if (!published) return;
          setBusy(true);
          setError(false);
          const result = await setBoardActivation(department, stage, published.version, !active).catch(() => null);
          setBusy(false);
          if (result) { update(result); setConfirming(false); }
          else setError(true);
        }} className="rounded-lg bg-blue-950 px-3 py-2 text-white disabled:opacity-50">{active ? 'Confirmar desactivación' : 'Confirmar activación'}</button>
        <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="px-3">Cancelar</button>
      </div>
    </div> : <button type="button" onClick={() => setConfirming(true)} className="rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-950">
      {active ? 'Desactivar envíos' : 'Activar versión publicada'}
    </button>)}
    {error && <p className="text-red-800" role="alert">No se pudo cambiar la activación. Recarga el tablero y vuelve a intentarlo.</p>}
  </section>;
}
