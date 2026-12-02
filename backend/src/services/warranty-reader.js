const items = (execution,node,run=0,output=0) => execution.data?.resultData?.runData?.[node]?.[run]?.data?.main?.[output] || [];
const plain = value => String(value || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi,'').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').slice(0,16000);
export function eventFromContext(context,meta,response={}) {
  return {...meta,context,destination:meta.channel==='email' ? context.EmailDestino || '' : context.WhatsappDestino || context.WhatsAppDestino || '',
    subject:context.asunto || '',message:meta.channel==='email' ? plain(context.cuerpo) : context.mensajeWhatsApp || context.TextoWA || '',
    type:context.tipo_aviso || context.IDEstadoOT || '',providerMessageId:response.messages?.[0]?.id || '',
    reason:meta.reason || context.MotivoBloqueoEmail || context.motivoNoEnvio || ''};
}
export function eventsFromWarrantyExecution(execution,workflowId) {
  const events=[]; const occurredAt=execution.stoppedAt || execution.startedAt;
  const isEmail=workflowId==='Pu0dm1oKPsI7w49R';
  const channel=isEmail?'email':'whatsapp';
  const sendNode=isEmail?'Send a message':'WhatsApp - Enviar';
  const sourceNode=isEmail?'Code - Recuperar Email':'IF - Teléfono válido1';
  const runs=execution.data?.resultData?.runData?.[sendNode] || [];
  for(const [runIndex,run] of runs.entries()) {
    if(run.error)continue;
    for(const [i,item] of (run.data?.main?.[0] || []).entries()) {
      const pairs=Array.isArray(item.pairedItem)?item.pairedItem:[item.pairedItem];
      const pair=pairs.length===1?pairs[0]:null;
      const source=run.source?.[pair?.input || 0];
      const context=source?.previousNode===sourceNode && Number.isInteger(pair?.item) ? items(execution,sourceNode,source.previousNodeRun || 0,source.previousNodeOutput || 0)[pair.item]?.json : null;
      const accepted=isEmail?item.json?.success===true:Boolean(item.json?.messages?.[0]?.id);
      if(!accepted)continue;
      const meta={workflowId,executionId:String(execution.id),channel,status:'accepted',occurredAt,eventKey:`${workflowId}:${execution.id}:${sendNode}:${runIndex}:${i}`};
      events.push(eventFromContext(context || {},{...meta,reason:context?'':'El envío consta en n8n, pero no se conserva un vínculo único con la OT.'},item.json));
    }
  }
  const checkNode=isEmail?'IF - Ya Enviado Supabase':'IF - Ya Enviado Supabase WA';
  for(const [i,item] of items(execution,checkNode).entries()) events.push(eventFromContext(item.json,{workflowId,executionId:String(execution.id),channel,status:'duplicate',occurredAt,eventKey:`${workflowId}:duplicate:${item.json.clave_envio || item.json.IDRegistro || i}:${String(occurredAt).slice(0,10)}`}));
  const blockedNode=isEmail?'If - EmailDestino valido':'No enviar - teléfono inválido';
  for(const [i,item] of items(execution,blockedNode,0,isEmail?1:0).entries()) events.push(eventFromContext(item.json,{workflowId,executionId:String(execution.id),channel,status:'blocked',occurredAt,eventKey:`${workflowId}:blocked:${item.json.clave_envio || item.json.IDOT || i}:${String(occurredAt).slice(0,10)}`}));
  if(execution.status==='error')events.push({workflowId,executionId:String(execution.id),channel:'sistema',status:'failed',occurredAt,eventKey:`${workflowId}:${execution.id}:execution-error`,reason:'La ejecución terminó con error. Revisar su detalle en n8n.'});
  return events;
}
