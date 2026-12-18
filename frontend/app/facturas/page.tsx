'use client';
import {ModuleMenu} from '@/components/module-menu';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import DocumentSections, { type PurchaseView } from '../../components/document-sections';
import PurchaseDocuments from '../../components/purchase-documents';
import TicketImageViewer from '../../components/ticket-image-viewer';
import AccountingAccounts from '../../components/accounting-accounts';
import { Check, X, RefreshCw, Receipt, Menu, LogOut, UploadCloud } from 'lucide-react';

const technicians = Array.from({length:17},(_,i)=>`TECNICO ${String(i+1).padStart(2,'0')}`);
const categories = ['Aparcamientos','Combustible','Revisión','Supermercados','Autopista','Comidas','Varios'];
type Fields = {cif_nif:string;technician:string;establishment:string;ticket_date:string;amount:string;currency:string;category:string;payment_method:string;document_type:string};
type Ticket = {paid_at:string|null;paid_by:string|null;liquidated_at:string|null;liquidated_by:string|null;is_test:boolean;id:string;technician:string|null;bot_alias:string;status:string;received_at:string;reviewed_at:string|null;reviewed_by:string|null;rejection_reason:string|null;version:number;proposed_data:Partial<Fields>&{amount_warning?:string};reviewed_data:Partial<Fields>};
type Detail = {data:Ticket;imageUrl:string;history:{id:number;actor:string;new_status:string;created_at:string;reason:string|null}[];tasks:{id:string;label?:string;destination:string;status:string;last_error:string|null}[]};
type LiquidatedSummary = {total:number;count:number;currency:string};
const empty:Fields = {cif_nif:'',technician:'',establishment:'',ticket_date:'',amount:'',currency:'EUR',category:'',payment_method:'',document_type:'TICKET'};
async function request(path:string, options?:RequestInit) {
  const response = await fetch(`/api/tickets${path}`,{...options,cache:'no-store',credentials:'same-origin'});
  const body = await response.json();
  if(response.status===401){window.location.replace('/facturas/login');throw new Error('Inicia sesión en Gestión documental.');}
  if(!response.ok) throw new Error(body.error || 'No se pudo completar la operación.');
  return body;
}
const ticketStatus=(r:Ticket)=>r.liquidated_at?'Liquidado':r.paid_at?'Pagado':r.status==='APROBADA'?'Aprobado':r.status==='RECHAZADA'?'Rechazado':'Pendiente';
const date = (value:string) => new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const money = (value:number,currency='EUR') => new Intl.NumberFormat('es-ES',{style:'currency',currency:currency==='VARIAS'?'EUR':currency}).format(value);
const control = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50';
const currentTicketsMonth = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit'}).format(new Date());
const fileToBase64 = (file:File) => new Promise<string>((resolve,reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
  reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
  reader.readAsDataURL(file);
});

export default function FacturasPage() {
  const [username,setUsername]=useState('');
  const [section,setSection]=useState<'tickets'|'purchases'|'accounting'>('tickets');
  const [purchaseView,setPurchaseView]=useState<PurchaseView>('all');
  const [menuOpen,setMenuOpen]=useState(false);
  const [sort,setSort]=useState('received_desc');
  const [zoomOpen,setZoomOpen]=useState(false),[amountConfirmed,setAmountConfirmed]=useState(false);
  const [uploadTech,setUploadTech]=useState(''),[uploadFile,setUploadFile]=useState<File|null>(null),[uploadError,setUploadError]=useState('');
  function selectTechnician(value:string){setSection('tickets');setTech(value);setPage(0);setMenuOpen(false);}
  function openUpload(value:string){setSection('tickets');setTech(value);setPage(0);setMenuOpen(false);setUploadTech(value);setUploadFile(null);setUploadError('');}
  function closeUpload(){if(!busy){setUploadTech('');setUploadFile(null);setUploadError('');}}
  function selectPurchaseView(value:PurchaseView){selection.current++;setBusy(false);setDetail(null);setZoomOpen(false);setSection('purchases');setPurchaseView(value);setMenuOpen(false);}
  function selectAccounting(){selection.current++;setBusy(false);setDetail(null);setZoomOpen(false);setSection('accounting');setMenuOpen(false);}
  useEffect(()=>{fetch('/api/tickets/auth/session',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(b=>setUsername(b?.data?.username||''));},[]);
  async function logout(){await fetch('/api/tickets/auth/logout',{method:'POST',credentials:'same-origin'});window.location.replace('/facturas/login');}
  const [month,setMonth]=useState(currentTicketsMonth);
  const [tech,setTech]=useState(''),[status,setStatus]=useState('PENDIENTE');
  const [page,setPage]=useState(0),[total,setTotal]=useState(0),[rows,setRows]=useState<Ticket[]>([]);
  const [liquidated,setLiquidated]=useState<LiquidatedSummary>({total:0,count:0,currency:'EUR'});
  const [detail,setDetail]=useState<Detail|null>(null),[form,setForm]=useState<Fields>(empty),[reason,setReason]=useState('');
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [detailError,setDetailError]=useState('');
  const generation=useRef(0), selection=useRef(0);
  const load=useCallback(async()=>{
    const current=++generation.current; setLoading(true);setError('');
    try {const result=await request(`?${new URLSearchParams({sort,month,status,technician:tech,page:String(page)})}`);if(current===generation.current){setRows(result.data);setTotal(result.total);setLiquidated(result.liquidated||{total:0,count:0,currency:'EUR'});}}
    catch(e){if(current===generation.current){setRows([]);setLiquidated({total:0,count:0,currency:'EUR'});setError(e instanceof Error?e.message:'No se pudo cargar.');}}
    finally{if(current===generation.current)setLoading(false);}
  },[tech,status,page,month,sort]);
  useEffect(()=>{load();},[load]);
  async function open(id:string){
    const current=++selection.current;setBusy(true);setDetailError('');setError('');
    try{const result:Detail=await request(`/${id}`);if(current!==selection.current)return;setDetail(result);setForm({...empty,...result.data.proposed_data,...result.data.reviewed_data,technician:technicians.includes(result.data.technician||'')?result.data.technician||'':''});setReason('');setZoomOpen(false);setAmountConfirmed(false);}
    catch(e){setError(e instanceof Error?e.message:'No se pudo abrir.');}
    finally{if(current===selection.current)setBusy(false);}
  }
  async function decide(next:string){
    if(!detail)return;setBusy(true);setDetailError('');setNotice('');
    try{await request(`/${detail.data.id}/decision`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:next,version:detail.data.version,reason,data:form,amount_confirmed:amountConfirmed})});setDetail(null);setNotice(next==='APROBADA'?'Factura aprobada. Las tareas de notificación y archivo están pendientes de procesar.':'Factura rechazada. La notificación está pendiente de procesar.');await load();}
    catch(e){setDetailError(e instanceof Error?e.message:'No se pudo guardar.');}
    finally{setBusy(false);}
  }
  async function markPaid(){
    if(!detail)return;setBusy(true);setDetailError('');
    try{const result=await request('/'+detail.data.id+'/paid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:detail.data.version})});setDetail({...detail,data:result.data});setNotice('Ticket '+result.data.id+' marcado pagado. Aviso de Telegram y actualización de Excel en cola.');await open(detail.data.id);await load();}
    catch(e){setDetailError(e instanceof Error?e.message:'No se pudo registrar el pago.');}
    finally{setBusy(false);}
  }
  async function markLiquidated(){
    if(!detail)return;setBusy(true);setDetailError('');
    try{const result=await request('/'+detail.data.id+'/liquidated',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:detail.data.version})});setDetail({...detail,data:result.data});setNotice('Ticket '+result.data.id+' marcado liquidado. Total liquidado actualizado.');await open(detail.data.id);await load();}
    catch(e){setDetailError(e instanceof Error?e.message:'No se pudo registrar la liquidación.');}
    finally{setBusy(false);}
  }
  async function uploadManualTicket(){
    if(!uploadTech||!uploadFile)return;setBusy(true);setUploadError('');setNotice('');
    try{
      const image_base64=await fileToBase64(uploadFile);
      const result=await request('/manual',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({technician:uploadTech,mime_type:uploadFile.type,image_base64})});
      setNotice('Ticket subido para '+uploadTech+'. Quedó pendiente de revisión.');
      setRows(prev=>[result.data,...prev.filter(row=>row.id!==result.data.id)]);
      setTotal(prev=>prev+1);
      setUploadTech('');setUploadFile(null);setSection('tickets');setTech(result.data.technician||uploadTech);setStatus('PENDIENTE');setMonth(currentTicketsMonth());setPage(0);
    }catch(e){setUploadError(e instanceof Error?e.message:'No se pudo subir el ticket.');}
    finally{setBusy(false);}
  }
  const field=(key:keyof Fields,label:string,options?:string[]) => <label className="space-y-1 text-xs font-semibold text-slate-600">{label}{options?<select disabled={busy||detail?.data.status!=='PENDIENTE'} className={control} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}><option value="">Seleccionar…</option>{options.map(x=><option key={x}>{x}</option>)}</select>:<input disabled={busy||detail?.data.status!=='PENDIENTE'} className={control} type={key==='ticket_date'?'date':'text'} inputMode={key==='amount'?'decimal':undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/>}</label>;
  return <main className="min-h-screen bg-slate-50 lg:pl-72">
    <ModuleMenu title="Gestión documental" user={username}>
      <DocumentSections section={section} technician={tech} purchaseView={purchaseView} onTechnician={selectTechnician} onUploadTicket={openUpload} onPurchaseView={selectPurchaseView} onAccounting={selectAccounting} />
    </ModuleMenu>
    {section==='accounting'?<div className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8"><AccountingAccounts/></div>:section==='purchases'?<div className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8"><PurchaseDocuments view={purchaseView}/></div>:<div className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-slate-500">Revisión de documentos de los técnicos</p><h1 className="text-3xl font-extrabold text-slate-950">{tech||'Tickets técnicos'}</h1><p className="mt-2 text-sm text-slate-500">Revisa la imagen y los datos antes de aprobar. Los documentos rechazados conservan su evidencia.</p></div><div className="flex flex-wrap gap-3">{tech&&<button onClick={()=>openUpload(tech)} disabled={busy} className="flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><UploadCloud size={16}/>Subir ticket</button>}<button onClick={load} disabled={loading} className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-semibold"><RefreshCw size={16}/>Actualizar</button></div></header>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4"><label className="space-y-1 text-sm font-semibold text-slate-700"><span className="block">Historial mensual</span><input aria-label="Mes del historial" type="month" min="2020-01" max="2100-12" value={month==='TODOS'?'':month} onChange={e=>{if(e.target.value){setMonth(e.target.value);setPage(0);}}} className="rounded-lg border px-3 py-2"/></label><button onClick={()=>{setMonth('TODOS');setPage(0);}} aria-pressed={month==='TODOS'} className="rounded-lg border px-3 py-2 text-sm font-semibold">Todos los meses</button><label className="space-y-1 text-sm font-semibold text-slate-700"><span className="block">Ordenar</span><select aria-label="Ordenar tickets" value={sort} onChange={e=>{setSort(e.target.value);setPage(0);}} className="rounded-lg border px-3 py-2"><option value="received_desc">Más recientes</option><option value="technician_asc">Técnico: menor a mayor</option><option value="technician_desc">Técnico: mayor a menor</option></select></label><p className="text-xs text-slate-500">Fotos y decisiones conservadas por técnico. Se muestran 50 documentos por página.</p></div>
    <div className="flex flex-wrap gap-2" aria-label="Estado">{[['PENDIENTE','Pendientes'],['APROBADA','Aprobadas'],['RECHAZADA','Rechazadas'],['PAGADO','Pagados'],['LIQUIDADO','Liquidados'],['TODAS','Todas']].map(([value,label])=><button key={value} aria-pressed={status===value} onClick={()=>{setStatus(value);setPage(0);}} className={`rounded-full px-4 py-2 text-sm font-semibold ${status===value?'bg-blue-100 text-blue-900':'bg-white text-slate-600'}`}>{label}</button>)}</div>
    <div className="rounded-xl border bg-white p-4">
      <p className="text-xs font-bold uppercase text-slate-500">Total liquidado {tech?`de ${tech}`:'del filtro actual'}</p>
      <p className="mt-1 text-2xl font-extrabold text-slate-950">{money(liquidated.total,liquidated.currency)}</p>
      <p className="mt-1 text-sm text-slate-500">{liquidated.count} tickets liquidados en {month==='TODOS'?'todos los meses':month}</p>
    </div>
    {error&&<p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    <section aria-label="Documentos" className="overflow-x-auto rounded-2xl border bg-white shadow-sm">{loading?<p className="p-12 text-center text-slate-500">Cargando documentos…</p>:error?<p className="p-8 text-center text-slate-500">No se pueden mostrar los documentos hasta resolver el error.</p>:rows.length===0?<div className="p-12 text-center text-slate-500"><Receipt className="mx-auto mb-3"/><p>No hay documentos en esta vista.</p></div>:<table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['ID ticket','Técnico','Recibido','Establecimiento','Importe','Estado',''].map((x,i)=><th key={i} aria-sort={i===1?(sort==='technician_asc'?'ascending':sort==='technician_desc'?'descending':'none'):undefined} className="px-4 py-3">{i===1?<button onClick={()=>{setSort(sort==='technician_asc'?'technician_desc':'technician_asc');setPage(0);}}>Técnico {sort==='technician_asc'?'↑':sort==='technician_desc'?'↓':'↕'}</button>:x}</th>)}</tr></thead><tbody>{rows.map(r=>{const v=r.status==='APROBADA'?r.reviewed_data:r.proposed_data;return <tr key={r.id} className="border-t"><td className="px-4 py-4 text-xs font-semibold"><span title={r.id} className="block max-w-[12rem] truncate">{r.id}</span></td><td className="px-4 py-4"><p className="font-semibold">{r.is_test&&<span className="mr-2 rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">PRUEBA</span>}{technicians.includes(r.technician||'')?r.technician:'Técnico por asignar'}</p><p className="text-xs text-slate-500">{v.payment_method||'Método por revisar'}</p></td><td className="px-4 py-4">{date(r.received_at)}</td><td className="px-4 py-4">{v.establishment||'Por revisar'}</td><td className="px-4 py-4">{v.amount??'—'} {v.currency||''}</td><td className="px-4 py-4"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{ticketStatus(r)}</span></td><td className="px-4 py-4"><button disabled={busy} onClick={()=>open(r.id)} className="font-bold text-blue-800">Revisar</button></td></tr>;})}</tbody></table>}</section>
    {!error&&<div className="flex items-center justify-between text-sm text-slate-500"><span>{total} documentos · página {page+1}</span><div className="flex gap-4"><button disabled={page===0||loading} onClick={()=>setPage(page-1)}>Anterior</button><button disabled={(page+1)*50>=total||loading} onClick={()=>setPage(page+1)}>Siguiente</button></div></div>}
    {detail&&<div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-3 sm:p-8"><section role="dialog" aria-modal="true" aria-labelledby="ticket-title" className="mx-auto max-w-6xl rounded-2xl bg-white p-5 shadow-xl"><div className="mb-5 flex items-center justify-between"><h2 id="ticket-title" className="break-all text-xl font-bold">{detail.data.is_test?'PRUEBA · ':''}Ticket {detail.data.id} · {technicians.includes(detail.data.technician||'')?detail.data.technician:'Técnico por asignar'}</h2><button autoFocus aria-label="Cerrar revisión" disabled={busy} onClick={()=>setDetail(null)} className="rounded-lg border p-2"><X size={18}/></button></div><div>{detail.data.is_test&&<p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">PRUEBA: copia de una ejecución anterior. La notificación se simula y la aprobación se exporta a un Excel de pruebas, separado del real.</p>}</div><div className="grid gap-6 lg:grid-cols-2"><div><button onClick={()=>setZoomOpen(true)} className="mb-2 block rounded-lg border px-3 py-2 text-sm font-semibold text-blue-800">Ampliar foto · Zoom</button><img src={detail.imageUrl} alt="Documento original enviado por Telegram" onClick={()=>setZoomOpen(true)} className="max-h-[70vh] w-full cursor-zoom-in rounded-xl bg-slate-50 object-contain" onError={()=>setDetailError('La vista previa ha caducado o no pudo cargarse. Cierra y vuelve a abrir el documento.')}/></div><div className="space-y-4">{detail.data.status==='PENDIENTE'&&detail.data.proposed_data.amount_warning&&<div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><p>{detail.data.proposed_data.amount_warning}</p><label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={amountConfirmed} onChange={e=>setAmountConfirmed(e.target.checked)}/>He contrastado el importe con la foto original</label></div>}<div className="grid gap-3 sm:grid-cols-2">{field('technician','Técnico',technicians)}{field('document_type','Tipo',['TICKET','FACTURA'])}{field('establishment','Establecimiento')}{field('cif_nif','CIF / NIF')}{field('ticket_date','Fecha real del ticket')}{field('amount','Importe (punto decimal)')}{field('currency','Moneda')}{field('category','Clasificación',categories)}{field('payment_method','Método de pago',['Pago con tarjeta','Pago en efectivo'])}</div>
      {detail.data.status==='PENDIENTE'?<><label className="block space-y-1 text-xs font-semibold text-slate-600">Motivo obligatorio si rechazas<textarea value={reason} maxLength={2000} disabled={busy} onChange={e=>setReason(e.target.value)} className={control} rows={3}/></label><div className="flex gap-3"><button onClick={()=>decide('APROBADA')} disabled={busy||Boolean(detail.data.proposed_data.amount_warning&&!amountConfirmed)} className="flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><Check size={16}/>Aprobar</button><button onClick={()=>decide('RECHAZADA')} disabled={busy||!reason.trim()} className="rounded-xl border border-rose-300 px-4 py-2 text-sm font-bold text-rose-800 disabled:opacity-50">Rechazar</button></div></>:<p className="rounded-xl bg-slate-50 p-3 text-sm">{detail.data.status==='APROBADA'?'Aprobado':ticketStatus(detail.data)} por {detail.data.reviewed_by}{detail.data.reviewed_at?` · ${date(detail.data.reviewed_at)}`:''}{detail.data.rejection_reason&&<span className="mt-2 block">Motivo: {detail.data.rejection_reason}</span>}</p>}
      {detail.data.status==='APROBADA'&&!detail.data.paid_at&&!detail.data.liquidated_at&&<div className="rounded-xl border border-blue-200 bg-blue-50 p-3"><p className="mb-3 text-sm">Registrar que este ticket ya está pagado. Se enviará «Ticket {detail.data.id} pagado» al mismo chat de origen.</p><button disabled={busy} onClick={markPaid} className="rounded-xl bg-blue-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Marcar pagado y avisar</button></div>}
      {detail.data.paid_at&&<p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Pagado · {date(detail.data.paid_at)} · {detail.data.paid_by}</p>}
      {detail.data.status==='APROBADA'&&!detail.data.liquidated_at&&<div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3"><p className="mb-3 text-sm">Marcar este ticket como liquidado. Se sumará al total liquidado del técnico y actualizará su estado en Excel.</p><button disabled={busy} onClick={markLiquidated} className="rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Marcar liquidado</button></div>}
      {detail.data.liquidated_at&&<p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">Liquidado · {date(detail.data.liquidated_at)} · {detail.data.liquidated_by}</p>}
      {detailError&&<p role="alert" className="text-sm text-rose-700">{detailError}</p>}
      <div className="border-t pt-4"><h3 className="font-bold">Historial</h3>{detail.history.length?detail.history.map(h=><p key={h.id} className="mt-2 text-xs text-slate-600">{date(h.created_at)} · {h.actor} · {h.new_status}{h.reason?` · ${h.reason}`:''}</p>):<p className="mt-2 text-xs text-slate-500">Pendiente de revisión.</p>}</div>
      <div><h3 className="font-bold">Notificación y archivo</h3>{detail.tasks.map(t=><p key={t.id} className="mt-2 text-xs text-slate-600">{t.label||(t.destination==='TELEGRAM'?'Respuesta al técnico':'OneDrive y Tickets Técnicos')} · {t.status}{t.last_error?` · ${t.last_error}`:''}</p>)}{!detail.tasks.length&&<p className="mt-2 text-xs text-slate-500">Se crearán las tareas al guardar la decisión.</p>}</div></div></div></section></div>}
    {zoomOpen&&detail&&<TicketImageViewer src={detail.imageUrl} onClose={()=>setZoomOpen(false)}/>}
    {uploadTech&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="upload-ticket-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase text-slate-500">Carga manual</p><h2 id="upload-ticket-title" className="text-xl font-extrabold text-slate-950">Subir ticket · {uploadTech}</h2></div>
          <button type="button" aria-label="Cerrar subida" disabled={busy} onClick={closeUpload} className="rounded-lg border p-2"><X size={18}/></button>
        </div>
        <label className="block space-y-2 text-sm font-semibold text-slate-700">
          <span>Foto del ticket</span>
          <input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e=>setUploadFile(e.target.files?.[0]||null)} className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-bold file:text-blue-900" />
        </label>
        <p className="mt-3 text-sm text-slate-500">Se guardará como pendiente para {uploadTech}; luego se revisa y se aprueba igual que los tickets recibidos por Telegram.</p>
        {uploadError&&<p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{uploadError}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" disabled={busy} onClick={closeUpload} className="rounded-xl border px-4 py-2 text-sm font-bold text-slate-700">Cancelar</button>
          <button type="button" disabled={busy||!uploadFile} onClick={uploadManualTicket} className="flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><UploadCloud size={16}/>Subir ticket</button>
        </div>
      </section>
    </div>}
  </div>}</main>;
}
