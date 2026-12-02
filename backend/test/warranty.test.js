import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { once } from 'node:events';
import { eventsFromWarrantyExecution } from '../src/services/warranty-reader.js';
import { normalizeWarrantyEvent, recordWarrantyEvents, warrantyCases } from '../src/services/warranty-store.js';
import { warrantyIntegrationRouter } from '../src/routes/warranties.js';
const workflowId='Pu0dm1oKPsI7w49R';
const context={IDOT:'OT-1',NROT:'PM-1',IDClienteOT:'C-1',IDClienteActivo:'C-1',IDActivo:'A-1',IDClienteEmail:'C-1',IDActivoEmail:'A-1',EmailDestino:'cliente@example.test',cuerpo:'<p>Mensaje</p>',asunto:'Aviso'};
const base={workflowId,executionId:'1',eventKey:'event-1',channel:'email',status:'accepted',context};
test('El lector sigue pairedItem y no la posición de salida',()=>{
  const execution={id:'12',stoppedAt:'2026-11-10T14:00:00Z',data:{resultData:{runData:{
    'Code - Recuperar Email':[{data:{main:[[{json:{...context,NROT:'PM-A'}},{json:{...context,NROT:'PM-B'}}]]}}],
    'Send a message':[{source:[{previousNode:'Code - Recuperar Email'}],data:{main:[[{json:{success:true},pairedItem:{item:1}}]]}}],
  }}}};
  assert.equal(eventsFromWarrantyExecution(execution,workflowId)[0].context.NROT,'PM-B');
  delete execution.data.resultData.runData['Send a message'][0].data.main[0][0].pairedItem;
  assert.equal(eventsFromWarrantyExecution(execution,workflowId)[0].context.NROT,undefined);
});
test('IDs completos separan los clientes y detectan vínculos inconsistentes',()=>{
  const a=normalizeWarrantyEvent(base);
  const b=normalizeWarrantyEvent({...base,eventKey:'2',context:{...context,IDClienteOT:'C-2'}});
  assert.notEqual(a.caseKey,b.caseKey); assert.equal(a.linkValidated,true);assert.equal(b.linkValidated,false);
  assert.throws(()=>normalizeWarrantyEvent({...base,workflowId:'otro'}));
  assert.throws(()=>normalizeWarrantyEvent({...base,occurredAt:'ayer'}));
});
test('Persistencia idempotente e identidad inmutable, sin gestión manual',async()=>{
  const dir=await fs.mkdtemp(path.join(process.cwd(),'warranty-test-')); process.env.WARRANTY_STORE_FILE=path.join(dir,'events.json');
  try{
    const first=await recordWarrantyEvents([base]);assert.equal(first.added,1);
    assert.equal((await recordWarrantyEvents([base])).added,0);
    await recordWarrantyEvents([{...base,eventKey:'next',status:'duplicate'}]);
    const updated=(await warrantyCases())[0];assert.equal(updated.review,undefined);assert.equal(updated.events.length,2);
    await assert.rejects(()=>recordWarrantyEvents([{...base,context:{...context,IDClienteOT:'ajeno'}}]),/conflicto/);
    assert.equal((await warrantyCases())[0].events.length,2);
  }finally{await fs.rm(dir,{recursive:true});}
});
test('El webhook falla cerrado y rechaza eventos sin identidad',async()=>{
  const app=express();app.use(express.json());app.use(warrantyIntegrationRouter); const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/events';
  try{
    delete process.env.N8N_WEBHOOK_SECRET;
    assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
    process.env.N8N_WEBHOOK_SECRET='test-only-secret';
    assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-cliente-secret':'incorrecto'},body:'{}'})).status,401);
    assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-cliente-secret':'test-only-secret'},body:'{}'})).status,400);
  }finally{server.close();await once(server,'close');delete process.env.N8N_WEBHOOK_SECRET;}
});
