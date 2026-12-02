import { ChevronDown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { logout } from './actions';
import { hasSession } from './session';
import Board from './board';
import type { ActivationStatus, BoardSettings, PublishedRule } from './board-settings';
import Expediente from './expediente';
import PptoReview from './ppto-review';
import { loadAutomationHistory } from './expediente-actions';
import { agendaConfigured } from './agenda';
import { agendaTechnicians } from './agenda-technicians';
import { demoCaseRpc, demoStoreConfigured, workflowRpc } from './expediente-store';

const pptoReviews = {
  accept: 'Aceptación confirmada',
  reject: 'Rechazo registrado',
  close: 'Revisión cerrada sin cambio comercial',
} as const;
const expertisStates: Record<string, string> = {
  CE: 'Cerrada', FRDO: 'Facturado', PTOA: 'Presupuesto aceptado', FAC: 'Facturar',
  FACC: 'Facturar cobrado', TER: 'Terminada', PTO: 'Pasar presupuesto', RC: 'Recaída',
  PREFAC: 'Pre-facturar Mango', EM: 'Pedido piezas', VOL: 'Volver', SO: 'Aviso taller',
  PT: 'Pieza taller', VAL: 'Valorar Mango', AB: 'Abierta', PR: 'Pedir pieza',
  PPTOMNGO: 'Pendiente de enviar valoración', ANU: 'Anulado', TAC: 'Aceptado (tablet)', TEN: 'Enviado (tablet)',
};

type PptoTest = {
  orderId: string;
  exitedAt?: string | null;
  exitState?: string | null;
  stage?: string;
  reviewDecision?: keyof typeof pptoReviews | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  recipient: string;
  reminders: { template: string; scheduledAt: string; status: string }[];
};

const madridDate = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Madrid',
});

const departments = [
  { id: 'comercial', name: 'Comercial' },
  { id: 'mantenimiento', name: 'Mantenimiento' },
] as const;

export default async function WorkflowPage({ searchParams }: { searchParams: Promise<{ departamento?: string; vista?: string; seccion?: string }> }) {
  if (!await hasSession()) redirect('/gestion-estados/login');
  const params = await searchParams;
  const selected = params.departamento === 'mantenimiento' ? 'mantenimiento' : 'comercial';
  const label = selected === 'comercial' ? departments[0].name : departments[1].name;
  const technicalService = params.seccion === 'servicio-tecnico';
  const pptoView = selected === 'comercial' && !technicalService && params.vista === 'ppto';
  const pptoTests = pptoView && demoStoreConfigured()
    ? await workflowRpc<PptoTest[]>('ppto_test_list', {}).catch(() => null)
    : null;
  const caseView = params.vista === 'expediente';
  const persisted = caseView && demoStoreConfigured();
  const [demoCase, automationJobs] = persisted ? await Promise.all([
    demoCaseRpc('load', { p_department: selected }).catch(() => null),
    loadAutomationHistory(selected),
  ]) : [null, []];
  const boardShared = !caseView && demoStoreConfigured();
  const [boardSettings, publications, activation] = boardShared ? await Promise.all([
    workflowRpc<BoardSettings>('board_load', { p_department: selected }).catch(() => null),
    workflowRpc<Record<string, PublishedRule>>('board_publications', { p_department: selected }).catch(() => null),
    workflowRpc<ActivationStatus>('activation_status', { p_department: selected }).catch(() => null),
  ]) : [null, null, null];
  const departmentUrl = `/gestion-estados?departamento=${selected}`;
  return <div className="min-h-screen bg-slate-100 text-slate-950 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
    <aside className="bg-[#082b5b] p-5 text-white lg:sticky lg:top-0 lg:h-screen">
      <Link href="/" className="flex items-center gap-3">
        <Image src="/icon.png" alt="" width={40} height={40} className="rounded-lg bg-white" />
        <span className="font-bold">DAVOFRÍO</span>
      </Link>
      <nav aria-label="Áreas del CRM" className="mt-6 space-y-2 border-t border-white/20 pt-5">
        <details open={!technicalService} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 font-semibold hover:bg-white/10 [&::-webkit-details-marker]:hidden">
            Seguimiento
            <ChevronDown aria-hidden="true" size={16} className="group-open:rotate-180" />
          </summary>
          <div className="mt-1 space-y-1 pl-3">
            {departments.map(department => <Link key={department.id}
              href={`/gestion-estados?departamento=${department.id}${caseView ? '&vista=expediente' : ''}`}
              aria-current={!technicalService && selected === department.id ? 'page' : undefined}
              className={`block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10 ${!technicalService && selected === department.id ? 'bg-white/15' : ''}`}>
              {department.name}
            </Link>)}
          </div>
        </details>
        <details open={technicalService} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 font-semibold hover:bg-white/10 [&::-webkit-details-marker]:hidden">
            Servicio técnico
            <ChevronDown aria-hidden="true" size={16} className="group-open:rotate-180" />
          </summary>
          <div className="mt-1 pl-3">
            <Link href="/gestion-estados?seccion=servicio-tecnico"
              aria-current={technicalService ? 'page' : undefined}
              className={`block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10 ${technicalService ? 'bg-white/15' : ''}`}>
              Avisos
            </Link>
          </div>
        </details>
      </nav>
    </aside>
    <main className="min-w-0 p-5 sm:p-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-blue-950 p-6 text-white">
        <div><Link href="/" className="text-sm text-blue-200">← Portal corporativo</Link>
          <h1 className="mt-2 text-2xl font-bold">{technicalService ? 'Servicio técnico' : 'Gestión de estados y automatizaciones'}</h1></div>
        <form action={logout}><button className="rounded-lg border border-white/30 px-4 py-2">Cerrar sesión</button></form>
      </header>
      {technicalService ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold">Avisos</h2>
          <p className="mt-2 text-sm text-slate-600">El módulo de avisos está en preparación.</p>
        </section>
      ) : <>
      <nav aria-label="Vistas del departamento" className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
        <Link href={departmentUrl} aria-current={!caseView && !pptoView ? 'page' : undefined}
          className={`border-b-2 px-4 py-2 text-sm font-semibold ${!caseView && !pptoView ? 'border-blue-900 text-blue-950' : 'border-transparent text-slate-600'}`}>Tablero</Link>
        <Link href={`${departmentUrl}&vista=expediente`} aria-current={caseView ? 'page' : undefined}
          className={`border-b-2 px-4 py-2 text-sm font-semibold ${caseView ? 'border-blue-900 text-blue-950' : 'border-transparent text-slate-600'}`}>Expediente de prueba</Link>
        {selected === 'comercial' && <Link href={`${departmentUrl}&vista=ppto`}
          aria-current={pptoView ? 'page' : undefined}
          className="border-b-2 border-transparent px-4 py-2 text-sm font-semibold text-slate-600 aria-[current=page]:border-blue-900">Pruebas PPTO</Link>}
      </nav>
      {pptoView ? <section className="space-y-4">
        <h2 className="text-lg font-bold">Presupuesto enviado · Pruebas internas</h2>
        {pptoTests === null && <p>No se pudieron cargar las pruebas PPTO.</p>}
        {pptoTests?.length === 0 && <p>Todavía no hay órdenes registradas para esta prueba.</p>}
        {pptoTests?.map(test => <article key={test.orderId} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">OT {test.orderId}</h3>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${test.exitedAt ? 'bg-slate-100 text-slate-700' : 'bg-blue-50 text-blue-900'}`}>
              {test.stage === 'quote-accepted' ? 'Presupuesto aceptado' : test.stage === 'rejected' ? 'Presupuesto rechazado' : test.exitedAt ? 'Salió de PPTO' : 'Presupuesto enviado'}
            </span>
          </div>
          {test.exitedAt && <p className="mt-2 text-sm text-slate-600">
            Salida detectada el <time dateTime={test.exitedAt}>{madridDate.format(new Date(test.exitedAt))}</time> (Madrid)
          </p>}
          {test.exitState && <p className="mt-1 text-sm text-slate-600">
            Estado en Expertis · {expertisStates[test.exitState] ?? 'Descripción pendiente'} ({test.exitState})
          </p>}
          {test.reviewDecision && <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
            {pptoReviews[test.reviewDecision]} · {test.reviewedBy}
            {test.reviewedAt && <> · <time dateTime={test.reviewedAt}>{madridDate.format(new Date(test.reviewedAt))}</time> (Madrid)</>}
          </p>}
          {test.exitedAt && test.stage === 'quote-sent' && !test.reviewDecision && <PptoReview orderId={test.orderId} />}
          <p className="mt-1 text-sm text-slate-600">{test.recipient}</p>
          <ul className="mt-4 divide-y divide-slate-200">
            {test.reminders.map(job => <li key={job.template} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
              <span>{job.template}</span>
              <time dateTime={job.scheduledAt}>{madridDate.format(new Date(job.scheduledAt))} (Madrid)</time>
              <span>{({ pending: 'Programado', sending: 'Enviando', sent: 'Enviado', cancelled: 'Cancelado', review: 'En revisión' })[job.status] ?? job.status}</span>
            </li>)}
          </ul>
        </article>)}
      </section> : caseView ? <Expediente key={selected} department={label} departmentId={selected} initial={demoCase} initialJobs={automationJobs} persisted={persisted} outlook={agendaConfigured()} technicians={agendaTechnicians()} /> : <Board key={selected} department={selected} label={label} shared={boardShared} initial={boardSettings} publications={publications} activation={activation} />}
      </>}
    </div>
    </main>
  </div>;
}
