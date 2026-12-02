'use client';

import { CalendarDays, CheckCircle2, ClipboardList, History } from 'lucide-react';
import { useState } from 'react';

import AutomationHistory, { type AutomationJob } from './automation-history';
import { issueClientConfirmationLink, loadAutomationHistory, queueAcceptanceTest, resolveAutomationReview, updateDemoCase } from './expediente-actions';
import { normalizeAgendaTechnician } from './agenda-technicians';
import type { Appointment, DemoCase, Department, Stage } from './expediente-store';
type Entry = { text: string; at: string };
const stages: Record<Stage, string> = {
  presented: 'Proyecto presentado',
  pending: 'Confirmación pendiente de validar',
  accepted: 'Proyecto aceptado',
};

const dateFormat = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid',
});

export default function Expediente({ department, departmentId, initial, initialJobs, persisted, outlook, technicians }: {
  department: string; departmentId: Department; initial: DemoCase | null; initialJobs: AutomationJob[] | null; persisted: boolean; outlook: boolean; technicians: string[];
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [clientLink, setClientLink] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [testNotice, setTestNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  async function refreshJobs() {
    if (!persisted) return;
    setRefreshing(true);
    const result = await loadAutomationHistory(departmentId).catch(() => null);
    setJobs(result);
    setRefreshing(false);
  }
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(persisted && !initial ? 'No se pudo cargar el expediente de Supabase.' : '');
  async function save(action: Parameters<typeof updateDemoCase>[2]) {
    if (!saved) return false;
    setBusy(true);
    setError('');
    const result = await updateDemoCase(departmentId, saved.revision, action).catch(() => ({ error: 'No se pudo guardar el cambio.' }));
    setBusy(false);
    if ('saved' in result && result.saved) {
      setSaved(result.saved);
      if (action.type === 'confirm' && departmentId === 'comercial' && !result.error) await refreshJobs();
      if (result.error) setError(result.error);
      return !result.error;
    }
    setError(result.error ?? 'No se pudo guardar el cambio.');
    return false;
  }

  const [localStage, setStage] = useState<Stage>('presented');
  const [localHistory, setHistory] = useState<Entry[]>([]);
  const [localAppointment, setAppointment] = useState<Appointment>();
  const [showAgenda, setShowAgenda] = useState(false);

  const stage = saved?.snapshot.stage ?? localStage;
  const history = saved?.snapshot.history ?? localHistory;
  const appointment = saved?.snapshot.appointment ?? localAppointment;
  const disabled = busy || (persisted && !saved);

  function record(text: string) {
    setHistory(previous => [{ text, at: new Date().toISOString() }, ...previous]);
  }

  return <section aria-labelledby="case-title" className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <p className="text-sm font-semibold text-slate-500">{department} · Expediente simulado</p>
        <h2 id="case-title" className="mt-1 text-2xl font-bold text-blue-950">Proyecto de prueba</h2>
      </div>
      <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-950">{stages[stage]}</p>
    </header>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold text-blue-950"><ClipboardList size={19} aria-hidden /> Confirmación del proyecto</h3>
        {stage === 'presented' && <>
          <p className="my-3 text-sm text-slate-600">A la espera de la respuesta del cliente.</p>
          <button type="button" className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50" disabled={disabled} onClick={() => {
            if (persisted) { void save({ type: 'respond' }); return; }
            setStage('pending');
            record('Respuesta simulada del cliente registrada.');
          }}>Simular confirmación del cliente</button>
          {persisted && <div className="mt-3 grid gap-2">
            <button type="button" disabled={disabled || linkBusy} onClick={async () => {
              setLinkBusy(true);
              const path = await issueClientConfirmationLink(departmentId).catch(() => null);
              setLinkBusy(false);
              if (!path) { setError('No se pudo generar el enlace. Recarga el expediente.'); return; }
              setError('');
              setClientLink(new URL(path, window.location.origin).href);
            }} className="w-fit rounded-lg bg-blue-950 px-4 py-2 text-sm font-semibold text-white">
              {linkBusy ? 'Generando…' : 'Generar enlace de confirmación'}
            </button>
            {clientLink && <><label className="text-sm">Enlace para el cliente (válido durante 7 días)
              <input readOnly value={clientLink} onFocus={event => event.target.select()} className="mt-1 block w-full rounded border p-2" />
            </label>
            <a href={clientLink.replace('/confirmar-proyecto?', '/confirmar-proyecto/correo?')} target="_blank" rel="noreferrer"
              className="w-fit text-sm font-semibold text-blue-900 underline">Ver correo de prueba</a></>}
          </div>}
        </>}
        {stage === 'pending' && <>
          <p className="my-3 text-sm text-slate-600">El cliente indicó que quiere avanzar. El equipo puede validar la respuesta.</p>
          {persisted && departmentId === 'comercial' && <p className="mb-3 text-sm text-slate-600">
            Al confirmar se programará de inmediato un correo de prueba para transformaciondigital@davofrio.com.
          </p>}
          <button type="button" className="rounded-lg bg-blue-950 px-4 py-2 text-sm font-semibold text-white" disabled={disabled} onClick={() => {
            if (persisted) { void save({ type: 'confirm' }); return; }
            setStage('accepted');
            record('El equipo validó la confirmación. Estado actualizado a Proyecto aceptado.');
          }}>Confirmar proyecto</button>
        </>}
        {stage === 'accepted' && <>
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-800"><CheckCircle2 size={17} aria-hidden /> Confirmación validada por el equipo</p>
          <p className="mt-2 text-sm text-slate-600">Secuencia de Proyecto aceptado pendiente de definir.</p>
          {persisted && departmentId === 'comercial' && <div className="mt-4 grid gap-2">
            <p className="text-sm text-slate-600">La prueba programa un envío a transformaciondigital@davofrio.com.</p>
            <button disabled={testBusy || jobs?.some(job => job.isTest)} type="button"
              className="w-fit rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-950 disabled:opacity-50"
              onClick={async () => {
                setTestBusy(true);
                setTestNotice('');
                const queued = await queueAcceptanceTest().catch(() => false);
                if (queued) await refreshJobs();
                setTestNotice(queued ? 'Prueba registrada. Consulta su estado en el historial.' : 'No se pudo programar la prueba.');
                setTestBusy(false);
              }}>{testBusy ? 'Programando…' : jobs?.some(job => job.isTest) ? 'Prueba registrada' : 'Programar correo de prueba'}</button>
            {testNotice && <p role="status" className="text-sm">{testNotice}</p>}
          </div>}
        </>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="flex items-center gap-2 font-bold text-blue-950"><CalendarDays size={19} aria-hidden /> Agenda</h3>
        <p className="my-3 text-sm text-slate-600">{outlook ? 'Calendario de info@davofrio.com. Citas internas de 30 minutos, sin invitados.' : 'Calendario previsto: info@davofrio.com. Las citas de esta vista son simuladas.'}</p>
        {saved?.snapshot.agendaRequest && <p className="my-3 text-sm text-amber-800">Pendiente de verificar en Outlook. Reintenta con la misma fecha y hora.</p>}
        {appointment && <p className="my-3 rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-950">
          {appointment.eventId ? 'Cita en Outlook' : 'Cita simulada'} · {appointment.date} · {appointment.time} (España peninsular)
          <span className="mt-1 block">{appointment.technician ? `Técnico: ${normalizeAgendaTechnician(appointment.technician)}` : 'Técnico sin asignar'}</span>
        </p>}
        {showAgenda ? <form className="space-y-4" onSubmit={async event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const date = String(values.get('date') ?? '');
          const time = String(values.get('time') ?? '');
          const technician = String(values.get('technician') ?? '');
          if (!date || !time || !technician) return;
          if (persisted) {
            if (await save({ type: 'appointment', appointment: { date, time, technician } })) setShowAgenda(false);
            return;
          }
          setAppointment({ date, time, technician });
          record(`Cita simulada guardada para el ${date} a las ${time} (España peninsular). Técnico asignado: ${technician}.`);
          setShowAgenda(false);
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Fecha <input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" required type="date" name="date" defaultValue={saved?.snapshot.agendaRequest?.date ?? appointment?.date} /></label>
            <label className="text-sm font-medium">Hora peninsular <input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" required type="time" name="time" defaultValue={saved?.snapshot.agendaRequest?.time ?? appointment?.time} /></label>
          </div>
          <label className="block text-sm font-medium">Técnico asignado
            <select name="technician" required defaultValue={normalizeAgendaTechnician(saved?.snapshot.agendaRequest?.technician ?? appointment?.technician ?? '')}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2">
              <option value="">Selecciona un técnico</option>
              {technicians.map(technician => <option key={technician} value={technician}>{technician}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2 text-sm">
            <button disabled={disabled} className="rounded-lg bg-blue-950 px-4 py-2 font-semibold text-white">Guardar cita de prueba</button>
            <button type="button" className="px-3 py-2 font-medium" onClick={() => setShowAgenda(false)}>Cancelar</button>
          </div>
        </form> : <button type="button" className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50" onClick={() => setShowAgenda(true)}>
          {appointment?.eventId ? 'Editar técnico o reprogramar' : 'Preparar cita de prueba'}
        </button>}
      </section>
    </div>
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="flex items-center gap-2 font-bold text-blue-950"><History size={19} aria-hidden /> Historial del expediente</h3>
      {history.length === 0 ? <p className="mt-3 text-sm text-slate-600">Todavía no hay acciones en este expediente.</p> :
        <ol className="mt-3 divide-y divide-slate-100">
          {history.map((entry, index) => <li key={history.length - index} className="flex flex-wrap justify-between gap-1 py-2 text-sm">
            <span>{entry.text}</span><time className="text-slate-500" dateTime={entry.at}>{dateFormat.format(new Date(entry.at))}</time>
          </li>)}
        </ol>}
    </section>
    <AutomationHistory jobs={jobs} refreshing={refreshing} onRefresh={() => void refreshJobs()}
      onResolve={async (id, action, note) => {
        const ok = await resolveAutomationReview(departmentId, id, action, note);
        if (ok) await refreshJobs();
        return ok;
      }} />
  </section>;
}
