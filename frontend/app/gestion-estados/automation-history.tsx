import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { commercialSchedule } from './commercial-email';

export type AutomationJob = {
  id: number;
  isTest?: boolean;
  reviewReason?: string | null;
  retryOf?: number | null;
  resolution?: 'confirmed_sent' | 'rescheduled' | null;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  canRetry?: boolean;
  stage: string;
  template: string;
  scheduledAt: string;
  completedAt: string | null;
  status: 'pending' | 'sending' | 'sent' | 'cancelled' | 'review';
};

const statusNames = {
  pending: 'Programado',
  sending: 'En ejecución',
  sent: 'Enviado',
  cancelled: 'Cancelado',
  review: 'En revisión',
};

const statusStyles = {
  pending: 'bg-blue-50 text-blue-900',
  sending: 'bg-indigo-50 text-indigo-900',
  sent: 'bg-emerald-50 text-emerald-900',
  cancelled: 'bg-slate-100 text-slate-700',
  review: 'bg-amber-50 text-amber-900',
};

const dateFormat = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid',
});

function templateTitle(job: AutomationJob) {
  const reference = job.template === 'solicitud-recibida' ? 'email-000' : job.template;
  return commercialSchedule[job.stage]?.find(email => email.reference === reference)?.title ?? job.template;
}

export default function AutomationHistory({ jobs, onRefresh, refreshing, onResolve }: {
  jobs: AutomationJob[] | null; onRefresh: () => void; refreshing: boolean;
  onResolve: (id: number, action: 'confirmed_sent' | 'rescheduled', note: string) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState<{ job: AutomationJob; action: 'confirmed_sent' | 'rescheduled' }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="automation-title">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h3 id="automation-title" className="flex items-center gap-2 font-bold text-blue-950">
        <MailCheck size={19} aria-hidden /> Historial de automatizaciones
      </h3>
      <button type="button" onClick={onRefresh} disabled={refreshing}
        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-blue-900 disabled:opacity-50">
        {refreshing ? 'Actualizando…' : 'Actualizar'}
      </button>
    </header>
    {jobs === null ? <p role="status" className="mt-3 text-sm text-red-800">No se pudo consultar la cola en Supabase.</p> :
      jobs.length === 0 ? <p role="status" className="mt-3 text-sm text-slate-600">Este expediente todavía no tiene correos programados.</p> :
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Correos del expediente. Horarios de España peninsular.</caption>
            <thead className="border-b border-slate-200 text-slate-600">
              <tr><th scope="col" className="p-2">Correo</th><th scope="col" className="p-2">Programado</th>
                <th scope="col" className="p-2">Resultado</th><th scope="col" className="p-2">Fecha del resultado</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map(job => <tr key={job.id}>
                <th scope="row" className="p-2 font-medium">{templateTitle(job)}{job.isTest && <span className="ml-2 text-xs text-slate-500">Prueba</span>}</th>
                <td className="whitespace-nowrap p-2"><time dateTime={job.scheduledAt}>{dateFormat.format(new Date(job.scheduledAt))}</time></td>
                <td className="p-2">
                  <span className={`inline-block whitespace-nowrap rounded-md px-2 py-1 font-semibold ${statusStyles[job.status]}`}>{job.resolution === 'rescheduled' ? 'Reprogramado' : statusNames[job.status]}</span>
                  {job.status === 'review' && <p className="mt-1 max-w-xs text-xs text-slate-700">
                    {job.reviewReason ?? 'Comprueba Outlook antes de reenviar.'}
                  </p>}
                  {job.resolution && <p className="mt-1 max-w-xs text-xs text-slate-700">
                    {job.resolution === 'confirmed_sent' ? 'Confirmado manualmente' : 'Resolución del intento'}
                    {job.resolvedAt ? ` · ${dateFormat.format(new Date(job.resolvedAt))}` : ''}. {job.resolutionNote}
                  </p>}
                  {job.retryOf && <p className="mt-1 text-xs text-slate-600">Reintento del envío #{job.retryOf}</p>}
                  {job.status === 'review' && !job.resolution && <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-blue-900">
                    <button type="button" className="underline" onClick={() => { setError(''); setSelected({ job, action: 'confirmed_sent' }); }}>Marcar como enviado</button>
                    {job.canRetry && <button type="button" className="underline"
                      onClick={() => { setError(''); setSelected({ job, action: 'rescheduled' }); }}>Reprogramar</button>}
                  </div>}
                </td>
                <td className="whitespace-nowrap p-2">{job.completedAt ? <time dateTime={job.completedAt}>{dateFormat.format(new Date(job.completedAt))}</time> : '—'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
    {selected && <form className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={async event => {
      event.preventDefault();
      if (busy) return;
      const note = String(new FormData(event.currentTarget).get('note') ?? '').trim();
      if (note.length < 3) { setError('Indica el motivo de la decisión.'); return; }
      setBusy(true);
      setError('');
      const success = await onResolve(selected.job.id, selected.action, note).catch(() => false);
      setBusy(false);
      if (success) setSelected(undefined);
      else setError('No se pudo resolver el correo. Actualiza el historial y comprueba si el expediente cambió.');
    }}>
      <h4 className="font-semibold">{selected.action === 'rescheduled' ? 'Reprogramar correo' : 'Marcar correo como enviado'} · {templateTitle(selected.job)}</h4>
      <p className="text-sm text-slate-600">{selected.action === 'rescheduled'
        ? 'Confirma en Outlook que el correo no salió. El nuevo intento se enviará al buzón interno de prueba.'
        : 'Confirma en Outlook que el correo ya salió.'}</p>
      <label className="block text-sm font-medium">Motivo
        <textarea name="note" required minLength={3} maxLength={400} className="mt-1 block w-full rounded-lg border p-2" />
      </label>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Guardar decisión</button>
        <button type="button" disabled={busy} onClick={() => setSelected(undefined)} className="px-3 text-sm">Cancelar</button>
      </div>
    </form>}
  </section>;
}
