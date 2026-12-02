import { createHash } from 'node:crypto';

export type ConfirmationStatus = 'ready' | 'registered' | 'invalid' | 'unavailable';

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function clientConfirmation(mode: 'status' | 'submit', token: string): Promise<ConfirmationStatus> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return 'invalid';
  const url = process.env.WORKFLOW_SUPABASE_URL;
  const key = process.env.WORKFLOW_SUPABASE_KEY;
  if (!url || !key) return 'unavailable';
  try {
    const response = await fetch(new URL(`/rest/v1/rpc/crm_workflow_demo_confirmation_${mode}`, url), {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_hash: tokenHash(token) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return 'unavailable';
    return await response.json() ?? 'invalid';
  } catch {
    return 'unavailable';
  }
}
