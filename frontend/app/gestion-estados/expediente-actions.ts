'use server';

import { type Appointment, type Department, type DemoCase, type Snapshot, demoCaseRpc, workflowRpc } from './expediente-store';

import { agendaConfigured, saveCalendarEvent } from './agenda';
import { agendaTechnicians, normalizeAgendaTechnician } from './agenda-technicians';

type Action = { type: 'respond' } | { type: 'confirm' } | { type: 'appointment'; appointment: Appointment };

export async function updateDemoCase(department: Department, revision: number, action: Action) {
  if (!['comercial', 'mantenimiento'].includes(department) || !Number.isSafeInteger(revision)) {
    return { error: 'Expediente inválido.' };
  }
  try {
    const current = await demoCaseRpc('load', { p_department: department });
    if (!current || current.revision !== revision) return { error: 'El expediente cambió. Recarga la vista antes de continuar.' };
    const snapshot: Snapshot = { ...current.snapshot };
    if (snapshot.agendaRequest && action.type !== 'appointment') return { error: 'Verifica la cita pendiente antes de actualizar el expediente.' };
    let text: string;
    switch (action.type) {
      case 'respond':
        if (snapshot.stage && snapshot.stage !== 'presented') return { error: 'La respuesta ya está registrada.' };
        snapshot.stage = 'pending';
        text = 'Respuesta simulada del cliente registrada.';
        break;
      case 'confirm':
        if (snapshot.stage !== 'pending') return { error: 'Primero registra la respuesta del cliente.' };
        if (department === 'comercial') {
          const saved = await workflowRpc<DemoCase | null>('demo_accept_and_queue', { p_revision: revision });
          return saved ? { saved } : { error: 'El expediente cambió. Recarga la vista antes de continuar.' };
        }
        snapshot.stage = 'accepted';
        text = 'El equipo validó la confirmación. Estado actualizado a Proyecto aceptado.';
        break;
      case 'appointment': {
        const { date, time } = action.appointment;
        const parsedDate = new Date(`${date}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+parsedDate) ||
            parsedDate.toISOString().slice(0, 10) !== date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
          return { error: 'Introduce una fecha y una hora válidas.' };
        }
        const technician = typeof action.appointment.technician === 'string' ? normalizeAgendaTechnician(action.appointment.technician) : '';
        if (!agendaTechnicians().includes(technician)) return { error: 'Selecciona un técnico de la agenda de Seguimiento.' };
        if (!agendaConfigured()) {
          snapshot.appointment = { date, time, technician };
          text = `Cita simulada guardada para el ${date} a las ${time} (España peninsular). Técnico asignado: ${technician}.`;
          break;
        }
        const request = snapshot.agendaRequest;
        if (request && Date.now() - request.startedAt < 30_000) {
          return { error: 'Hay una cita en proceso. Espera unos segundos y recarga la vista.' };
        }
        if (request && (request.date !== date || request.time !== time || (request.technician && normalizeAgendaTechnician(request.technician) !== technician))) {
          return { error: 'Verifica primero la cita pendiente con la fecha y hora que se enviaron.' };
        }
        snapshot.agendaRequest = { date, time, technician, startedAt: Date.now() };
        const reserved = await demoCaseRpc('save', { p_department: department, p_revision: revision, p_snapshot: snapshot });
        if (!reserved) return { error: 'El expediente cambió. Recarga la vista antes de continuar.' };
        const previousId = snapshot.appointment?.eventId;
        let eventId: string;
        try {
          eventId = await saveCalendarEvent(department, { date, time, technician }, previousId);
        } catch (error) {
          return { saved: reserved, error: error instanceof Error ? error.message + ' Recarga antes de reintentar.' : 'El resultado de Outlook está pendiente.' };
        }
        delete snapshot.agendaRequest;
        snapshot.appointment = { date, time, technician, eventId };
        text = `Cita de prueba ${previousId ? 'reprogramada' : 'creada'} en Outlook para el ${date} a las ${time} (España peninsular). Técnico asignado: ${technician}.`;
        revision = reserved.revision;
        break;
      }
      default:
        return { error: 'Acción inválida.' };
    }
    snapshot.history = [{ text, at: new Date().toISOString() }, ...(snapshot.history ?? [])];
    const saved = await demoCaseRpc('save', { p_department: department, p_revision: revision, p_snapshot: snapshot });
    return saved ? { saved } : { error: 'El expediente cambió. Recarga la vista antes de continuar.' };
  } catch {
    return { error: 'No se pudo guardar el cambio en Supabase.' };
  }
}

export async function loadAutomationHistory(department: Department) {
  if (department !== 'comercial' && department !== 'mantenimiento') return null;
  try {
    return await workflowRpc<import('./automation-history').AutomationJob[]>('demo_jobs', { p_department: department });
  } catch {
    return null;
  }
}

export async function queueAcceptanceTest() {
  try {
    return await workflowRpc<boolean>('demo_acceptance_test', {});
  } catch {
    return false;
  }
}

export async function issueClientConfirmationLink(department: Department) {
  if (department !== 'comercial' && department !== 'mantenimiento') return null;
  const { randomBytes } = await import('node:crypto');
  const { tokenHash } = await import('./client-confirmation');
  const token = randomBytes(32).toString('base64url');
  try {
    const issued = await workflowRpc<boolean>('demo_confirmation_issue', { p_department: department, p_hash: tokenHash(token) });
    return issued ? `/confirmar-proyecto?t=${token}` : null;
  } catch {
    return null;
  }
}

export async function resolveAutomationReview(department: Department, id: number, action: 'confirmed_sent' | 'rescheduled', note: string) {
  if ((department !== 'comercial' && department !== 'mantenimiento') || !Number.isSafeInteger(id) || id < 1 ||
      (action !== 'confirmed_sent' && action !== 'rescheduled') ||
      typeof note !== 'string' || note.trim().length < 3 || note.trim().length > 400) return false;
  try {
    return await workflowRpc<boolean>('demo_resolve_job', { p_department: department, p_job: id, p_action: action, p_note: note.trim() });
  } catch {
    return false;
  }
}
