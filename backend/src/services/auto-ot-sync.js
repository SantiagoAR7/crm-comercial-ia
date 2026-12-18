import { reconcileHitachi } from './auto-ot-reconcile.js';
import { biQuery, isBiSqlConfigured } from './bi-sql.js';
import { recordInbox, inboxFromExecution } from './auto-ot-inbox.js';
import { recordAutoOts } from './auto-ot-store.js';
import { recordsFromOtExecution, expertisDateToIso } from './auto-ot-reader.js';

const workflowIds = ['8HNe5J3XiH7qExwk', '6qIuhvVrIAxkOwpi', 'npBZdrbtqWTGsRpb'];
const seen = new Set();
let running = false, sqlCounter = 0;
let state = { lastSyncAt: null, lastSqlSyncAt: null, error: null, sqlError: null };
export const autoOtSyncStatus = () => ({ ...state, running, enabled: Boolean(process.env.SOCIAL_N8N_API_KEY || isBiSqlConfigured()) });

async function n8n(path) {
  const base = (process.env.SOCIAL_N8N_API_URL || 'https://n8n.iadavofrio.com/api/v1').replace(/\/$/, '');
  const response = await fetch(base + path, {
    headers: { 'X-N8N-API-KEY': process.env.SOCIAL_N8N_API_KEY }, signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error('n8n no disponible (HTTP ' + response.status + ').');
  return response.json();
}

async function importSqlHistory() {
  if (!isBiSqlConfigured()) return;
  const rows = await biQuery(
    "SELECT TOP (1000) OT.IDOT,OT.NROT,OT.DescOT,OT.DescProblema,OT.IDActivo,OT.IDCliente,OT.RefPedidoCliente," +
    "OT.PersonaContacto,OT.TelefonoContacto,OT.FechaCreacionAudi,ACT.DescActivo,ACT.NSerie,ACT.NSerieFabricante," +
    "COALESCE(NULLIF(CL.RazonSocial,''),CL.DescCliente) AS ClienteNombre " +
    "FROM xDavofrio.dbo.tbMntoOT OT LEFT JOIN xDavofrio.dbo.tbMaestroActivo ACT ON ACT.IDActivo=OT.IDActivo " +
    "LEFT JOIN xDavofrio.dbo.tbMaestroCliente CL ON CL.IDCliente=OT.IDCliente " +
    "WHERE OT.DescOT LIKE '[[]PRUEBA N8N - ELIMINAR MANUALMENTE]%' " +
    "AND ISNULL(OT.RefPedidoCliente,'')<>'' ORDER BY OT.IDOT DESC",
  );
  await recordAutoOts(rows.map(ot => ({
    IDOT: ot.IDOT, NROT: ot.NROT, verifiedBy: 'expertis_sql', createdAt: expertisDateToIso(ot.FechaCreacionAudi),
    description: ot.DescOT, problem: ot.DescProblema, isTest: true,
    externalReference: ot.RefPedidoCliente,
    person: { name: ot.PersonaContacto, phone: ot.TelefonoContacto },
    asset: { id: ot.IDActivo, description: ot.DescActivo, serial: ot.NSerieFabricante || ot.NSerie },
    client: { id: ot.IDCliente, name: ot.ClienteNombre },
    notification: { status: 'unknown' },
    events: [{ key: 'sql:' + ot.IDOT, type: 'verified', at: expertisDateToIso(ot.FechaCreacionAudi), message: 'OT de automatización localizada y verificada en Expertis.' }],
  })));
  state.lastSqlSyncAt = new Date().toISOString();
}

export async function syncAutoOts() {
  if (running) return;
  running = true;
  try {
    if (process.env.SOCIAL_N8N_API_KEY) {
      for (const workflowId of workflowIds) {
        const list = await n8n('/executions?workflowId=' + workflowId + '&limit=50');
        for (const item of list.data || []) {
          if (seen.has(String(item.id)) || !['success', 'error', 'crashed', 'waiting', 'running', 'new'].includes(item.status)) continue;
          const execution = await n8n('/executions/' + encodeURIComponent(item.id) + '?includeData=true');
          const confirmed = recordsFromOtExecution(execution, workflowId);
          await recordAutoOts(confirmed);
          await recordInbox(inboxFromExecution(execution, workflowId, confirmed));
          if (['success', 'error', 'crashed'].includes(item.status)) seen.add(String(item.id));
          if (seen.size > 1000) seen.delete(seen.values().next().value);
        }
      }
    }
    state.lastSyncAt = new Date().toISOString();
    state.error = null;
    if (sqlCounter++ % 10 === 0) {
      try { await reconcileHitachi(); await importSqlHistory(); state.sqlError = null; }
      catch { state.sqlError = 'No se pudo actualizar la verificación histórica de Expertis.'; }
    }
  } catch (error) {
    state.error = String(error.message).slice(0, 200);
  } finally { running = false; }
}

export function startAutoOtSync() {
  void syncAutoOts().catch(error => console.error('OT history sync:', error.message));
  setInterval(() => void syncAutoOts().catch(error => console.error('OT history sync:', error.message)), 60000).unref();
}
