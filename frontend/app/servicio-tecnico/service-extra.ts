export type ExtraWork = {
  id: string;
  description: string;
  recordedAt: string;
  technician: string;
  amount?: number;
  decision?: { outcome: 'accepted' | 'rejected'; at: string; name?: string; recipient?: string };
  mail?: { attempt: string; recipient: string; state: 'sending' | 'accepted' | 'failed' | 'unknown'; at: string };
};

export function extraStatus(extra: ExtraWork) {
  if (extra.decision) return extra.decision.outcome === 'accepted' ? 'Aceptado' : 'Rechazado';
  return extra.amount === undefined ? 'Por cotizar' : 'Pendiente de aprobación';
}

export const extraMoney = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
