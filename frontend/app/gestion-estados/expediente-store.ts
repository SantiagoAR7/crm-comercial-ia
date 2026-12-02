import { hasSession } from './session';

export type Department = 'comercial' | 'mantenimiento';
export type Stage = 'presented' | 'pending' | 'accepted';
export type Appointment = { date: string; time: string; eventId?: string; technician?: string };
export type Snapshot = {
  agendaRequest?: { date: string; time: string; technician?: string; startedAt: number };
  stage?: Stage;
  history?: { text: string; at: string }[];
  appointment?: Appointment;
};
export type DemoCase = { department: Department; revision: number; snapshot: Snapshot };

export function demoStoreConfigured() {
  return Boolean(process.env.WORKFLOW_SUPABASE_URL && process.env.WORKFLOW_SUPABASE_KEY);
}

export function demoCaseRpc(name: 'load' | 'save', args: Record<string, unknown>) {
  return workflowRpc<DemoCase | null>(`demo_${name}`, args);
}

export async function workflowRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!await hasSession()) throw new Error('Sesión requerida.');
  const url = process.env.WORKFLOW_SUPABASE_URL;
  const key = process.env.WORKFLOW_SUPABASE_KEY;
  if (!url || !key) throw new Error('Supabase no está configurado.');
  const response = await fetch(new URL(`/rest/v1/rpc/crm_workflow_${name}`, url), {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('No se pudo acceder al expediente de prueba.');
  return response.json();
}
