import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createPurchaseDocumentsRouter } from '../src/routes/purchase-documents.js';

const id='11111111-1111-4111-8111-111111111111';
const signature='a'.repeat(64);
test('manual upload fixes actor and scope and queues raw files without exposing the secret',async()=>{
 await fixture(async(base,calls)=>{
 const r=await fetch(base+'/manual-upload?isTest=true&companyId=OTHER',{method:'POST',headers:{'Content-Type':'application/pdf','x-file-name':encodeURIComponent('Factura nº 1.pdf')},body:'%PDF-1.4\nfixture'});
 assert.equal(r.status,202);const call=calls[0];assert.ok(call.url.endsWith('/manual-uploads'));const b=JSON.parse(call.options.body);assert.equal(b.companyId,'DAVOFRIO');assert.equal(b.actor,'reviewer@davofrio.com');assert.equal(b.isTest,true);assert.equal(b.fileName,'Factura nº 1.pdf');assert.equal(Buffer.from(b.base64,'base64').toString(),'%PDF-1.4\nfixture');
 const invalid=await fetch(base+'/manual-upload',{method:'POST',headers:{'Content-Type':'text/plain'},body:'x'});assert.equal(invalid.status,422);assert.equal(calls.length,1);
 });
});
async function fixture(run,{user='reviewer@davofrio.com',fetchImpl}={}){
  const calls=[];
  const fetcher=async(url,options)=>{calls.push({url,options});return fetchImpl?fetchImpl(url,options):Response.json(url.includes('/cases/')?{ok:true,data:{id,document:{companyId:'DAVOFRIO',isTest:false},details:{deliveryIds:[]}}}:{ok:true,data:[]});};
  const app=express();app.use(express.json());app.use((req,_res,next)=>{if(user)req.ticketsUser={email:user};next();});
  app.use('/api/purchase-documents',createPurchaseDocumentsRouter({fetchImpl:fetcher,company:()=> 'DAVOFRIO',getSecret:()=> 'integration-secret',reviewers:()=>['reviewer@davofrio.com']}));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{await run('http://127.0.0.1:'+server.address().port+'/api/purchase-documents',calls);}finally{await new Promise(r=>server.close(r));}
}
test('purchase documents requires an authenticated authorized reviewer',async()=>{
  for(const [user,status] of [[null,401],['other@davofrio.com',403]])await fixture(async(base,calls)=>{assert.equal((await fetch(base)).status,status);assert.equal(calls.length,0);},{user});
});
test('purchase list fixes company and defaults to real environment',async()=>{
  await fixture(async(base,calls)=>{const r=await fetch(base+'?companyId=OTHER');assert.equal(r.status,200);assert.equal(calls.length,3);for(const c of calls){const u=new URL(c.url);assert.equal(u.searchParams.get('companyId'),'DAVOFRIO');assert.equal(u.searchParams.get('isTest'),'false');assert.equal(c.options.headers['x-admin-secret'],'integration-secret');}assert.equal(r.headers.get('cache-control'),'no-store');assert.ok(!(await r.text()).includes('integration-secret'));});
});
test('purchase detail hides test records and other companies',async()=>{
  for(const document of [{companyId:'OTHER',isTest:false},{companyId:'DAVOFRIO',isTest:true}])await fixture(async(base)=>assert.equal((await fetch(base+'/'+id)).status,404),{fetchImpl:async()=>Response.json({ok:true,data:{document,details:{}}})});
});
test('approval takes actor from session and passes optimistic signature',async()=>{
  await fixture(async(base,calls)=>{const r=await fetch(base+'/'+id+'/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({actor:'forged@example.com',expectedSignature:signature})});assert.equal(r.status,200);const call=calls.find(c=>c.options.method==='POST');assert.deepEqual(JSON.parse(call.options.body),{actor:'reviewer@davofrio.com',expectedSignature:signature});});
});
test('approval rejects invalid signature before calling the service',async()=>{
  await fixture(async(base,calls)=>{const r=await fetch(base+'/'+id+'/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedSignature:'stale'})});assert.equal(r.status,422);assert.equal(calls.length,0);});
});
test('internal errors do not disclose addresses or secrets',async()=>{
  await fixture(async(base)=>{const r=await fetch(base);assert.equal(r.status,503);assert.ok(!(await r.text()).includes('sensitive'));},{fetchImpl:async()=>{throw Error('sensitive upstream token');}});
});
test('attachment checks company and test scope before returning the original',async()=>{
  await fixture(async(base)=>assert.equal((await fetch(base+'/attachments/'+id)).status,404),{fetchImpl:async()=>Response.json({companyId:'OTHER',isTest:false,mimeType:'application/pdf',base64:Buffer.from('sensitive').toString('base64')})});
});
test('attachment route is not captured by the document detail route',async()=>{
  await fixture(async(base,calls)=>{
    const r=await fetch(base+'/attachments/'+id);
    assert.equal(r.status,200);
    assert.equal(r.headers.get('content-type'),'application/pdf');
    assert.equal(await r.text(),'original');
    assert.equal(calls[0].url.endsWith('/attachments/'+id),true);
    assert.equal(calls.length,1);
  },{fetchImpl:async()=>Response.json({companyId:'DAVOFRIO',isTest:false,mimeType:'application/pdf',base64:Buffer.from('original').toString('base64')})});
});
test('explicit test view stays within the company and cannot approve',async()=>{
 await fixture(async(base,calls)=>{assert.equal((await fetch(base+'?isTest=true&companyId=OTHER')).status,200);assert.ok(calls.every(c=>new URL(c.url).searchParams.get('companyId')==='DAVOFRIO'&&new URL(c.url).searchParams.get('isTest')==='true'));const n=calls.length;const r=await fetch(base+'/'+id+'/approve?isTest=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedSignature:signature})});assert.equal(r.status,409);assert.equal(calls.length,n);});
});
test('test details and originals require explicit test mode',async()=>{
 await fixture(async(base)=>{assert.equal((await fetch(base+'/'+id)).status,404);assert.equal((await fetch(base+'/'+id+'?isTest=true')).status,200);},{fetchImpl:async()=>Response.json({ok:true,data:{id,document:{companyId:'DAVOFRIO',isTest:true},details:{deliveryIds:[]}}})});
});
test('simulation is test-only and uses the authenticated actor',async()=>{
 await fixture(async(base,calls)=>{let r=await fetch(base+'/'+id+'/simulate-approval',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedSignature:signature})});assert.equal(r.status,409);assert.equal(calls.length,0);r=await fetch(base+'/'+id+'/simulate-approval?isTest=true',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({actor:'forged',expectedSignature:signature})});assert.equal(r.status,200);const call=calls.find(c=>c.options.method==='POST');assert.ok(call.url.endsWith('/simulate-approval'));assert.equal(JSON.parse(call.options.body).actor,'reviewer@davofrio.com');assert.equal((await r.json()).accountingExecuted,false);},{fetchImpl:async()=>Response.json({ok:true,data:{id,document:{companyId:'DAVOFRIO',isTest:true},details:{deliveryIds:[]}}})});
});
test('Excel export requires reviewer session, fixes company and separates test mode',async()=>{
 await fixture(async(base,calls)=>{const r=await fetch(base+'/export.xlsx?isTest=true&companyId=OTHER');assert.equal(r.status,200);assert.ok(r.headers.get('content-disposition').includes('PRUEBA'));const u=new URL(calls[0].url);assert.equal(u.pathname,'/excel/download');assert.equal(u.searchParams.get('companyId'),'DAVOFRIO');assert.equal(u.searchParams.get('isTest'),'true');assert.equal(r.headers.get('cache-control'),'no-store');},{fetchImpl:async()=>new Response(Buffer.from([0x50,0x4b,0x03,0x04]),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}})});
 await fixture(async(base,calls)=>{assert.equal((await fetch(base+'/export.xlsx?isTest=true')).status,401);assert.equal(calls.length,0);},{user:null});
 await fixture(async(base)=>assert.equal((await fetch(base+'/export.xlsx')).status,503),{fetchImpl:async()=>Response.json({unexpected:'not an xlsx'})});
});
