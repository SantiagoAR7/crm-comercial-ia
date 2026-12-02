import { createHash } from 'node:crypto';
import type { Appointment, Department } from './expediente-store';

export function agendaConfigured() {
  return Boolean(process.env.WORKFLOW_AGENDA_URL && process.env.WORKFLOW_AGENDA_KEY);
}

export async function saveCalendarEvent(department: Department, appointment: Appointment, eventId?: string) {
  const url = process.env.WORKFLOW_AGENDA_URL;
  const key = process.env.WORKFLOW_AGENDA_KEY;
  if (!url || !key) throw new Error('Agenda sin configurar.');

  const start = `${appointment.date}T${appointment.time}:00`;
  const end = new Date(Date.parse(`${start}Z`) + 30 * 60_000).toISOString().slice(0, 19);
  const transactionId = createHash('sha256').update(`davofrio-agenda-demo:${department}`).digest('hex');
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Davofrio-Agenda': key },
    body: JSON.stringify({ department, start, end, eventId, transactionId, technician: appointment.technician }),
    cache: 'no-store',
    signal: AbortSignal.timeout(16_000),
  });
  if (!response.ok) throw new Error(`Outlook no confirmó la cita (${response.status}).`);
  const payload = await response.json();
  const event = Array.isArray(payload) ? payload[0] : payload;
  if (typeof event?.id !== 'string' || !event.id || (eventId && event.id !== eventId)) {
    throw new Error('Outlook no devolvió el identificador esperado.');
  }
  return event.id as string;
}
