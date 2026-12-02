import fs from 'node:fs/promises';
import { recordWarrantyEvents, workflowIds } from './warranty-store.js';
const stateFile=()=>process.env.WARRANTY_SYNC_FILE || '/app/data/warranty-sync.json';
let state={lastSyncAt:null,lastError:null}; let running=false;
export const warrantySyncStatus=()=>({...state,enabled:Boolean(process.env.SOCIAL_N8N_API_KEY),running});
export async function syncWarrantyErrors() {
  if(running || !process.env.SOCIAL_N8N_API_KEY)return;
  running=true;
  try {
    const base=process.env.SOCIAL_N8N_API_URL || 'https://n8n.iadavofrio.com/api/v1';
    for(const workflowId of workflowIds) {
      const r=await fetch(`${base}/executions?workflowId=${workflowId}&status=error&limit=20`,{headers:{'X-N8N-API-KEY':process.env.SOCIAL_N8N_API_KEY},signal:AbortSignal.timeout(30000)});
      if(!r.ok)throw Error(`n8n HTTP ${r.status}`);
      const list=await r.json();
      await recordWarrantyEvents((list.data || []).map(e=>({workflowId,executionId:String(e.id),channel:'sistema',status:'failed',occurredAt:e.stoppedAt || e.startedAt,eventKey:`${workflowId}:${e.id}:execution-error`,reason:'La ejecución terminó con error. Revisar el detalle en n8n; no se ha reintentado ningún envío.'})));
    }
    state={lastSyncAt:new Date().toISOString(),lastError:null};
  }catch(e){state={...state,lastError:String(e.message).slice(0,200)};}
  finally{running=false;}
  await fs.writeFile(stateFile()+'.tmp',JSON.stringify(state),{mode:0o600}); await fs.rename(stateFile()+'.tmp',stateFile());
}
export function startWarrantySync() {
  if(!process.env.SOCIAL_N8N_API_KEY)return;
  void syncWarrantyErrors().catch(e=>console.error('Warranty sync storage:',e.message));
  setInterval(()=>void syncWarrantyErrors().catch(e=>console.error('Warranty sync storage:',e.message)),60000).unref();
}
