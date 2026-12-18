import {Heading,Controls} from './admin-kit';
import Link from 'next/link';
import {createHmac} from 'node:crypto';
import {getServiceAccess} from './service-access';
const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
const card='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const btn='rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50';
const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const cash=(n:number)=>n==null?'—':eur.format(n);
const fmt=(d:string)=>d?d.split('-').reverse().join('/'):'—';
import {QuoteQueue} from './service-operations';
type Item={id:number,num:string,fecha:string,cliente:string,detalle:string};
type Offer=Item & {codigo:string,rev:number,estado:number,etiqueta:string,importe:number,vence:string,cambio:string,ot:string,situacion:string};
type Order=Item & {estado:string,inicio:string,entrada:string,final:string,apto:boolean,eventos:{paso:number,fecha:string,estado:string}[]};
type Report={rows:Offer[],work:Order[],active:boolean|null,lines:{id:number,concepto:string,cantidad:number,precio:number,base:number,iva:number,total:number}[]};
const tabs={resumen:'Resumen',todos:'Todos',pto:'Por presupuestar',diseno:'Borradores',curso:'En curso',enviados:'Enviados · PPTO',aceptados:'Aceptados',rechazados:'Rechazados',sin:'Sin respuesta',seguimiento:'Seguimiento',caducados:'Caducados',programar:'Por programar',ot:'Con OT',crm:'CRM y adicionales'};
async function load(year:number,id:number):Promise<Report>{
 const time=String(Date.now()),secret=process.env.SERVICE_DELIVERY_SECRET;
 if(!secret)throw Error();
 const url=new URL('/api/service-expertis/presupuestos',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 url.searchParams.set('year',String(year));
 url.searchParams.set('id',String(id));
 const signature=createHmac('sha256',secret).update('quotes:'+time+':'+year+':'+id).digest('hex');
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(24000),headers:{'x-service-time':time,'x-service-signature':signature}});
 if(!res.ok)throw Error();
 return res.json();
}
export default async function QuotesReader({params:p}:{params:Record<string,string|undefined>}){
 if((await getServiceAccess())?.role!=='admin')return null;
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'}),current=Number(today.slice(0,4));
 const y=Number(p.anio)>=2000&&Number(p.anio)<=current&&Number.isInteger(Number(p.anio))?Number(p.anio):current;
 const tab=Object.keys(tabs).find(k=>k===(p.lista||(p.estado?'crm':''))) as keyof typeof tabs|undefined||'resumen';
 const m=/^(0[1-9]|1[012])$/.test(p.mes||'')?p.mes!:'';
 const q=(p.buscar||'').trim().slice(0,100),page=Math.max(1,parseInt(p.pag||'')||1);
 const href=(lista:string,pag=1,id=0,mes=m)=>'/servicio-tecnico?'+new URLSearchParams({vista:'presupuestos',lista,anio:String(y),mes,buscar:q,pag:String(pag),idOferta:String(id)});
 const nav=<><Heading view="presupuestos" note={tab==='crm'?'Gestión interna':'Expertis · Importes sin IVA'}/><Controls view="presupuestos" tabs={tabs} tab={tab} y={y} m={m} q={q} reset={'/servicio-tecnico?vista=presupuestos&lista='+tab}/></>;
 if(tab==='crm')return <div className="adm-area space-y-5">{nav}<QuoteQueue filter={p.estado}/></div>;
 const id=Number(p.idOferta)||0,data=await load(y,id).catch(()=>null);
 if(!data)return <>{nav}<p role="alert">No se pudo consultar Expertis. Vuelve a intentarlo.</p></>;
 const key=(r:Offer)=>JSON.stringify([r.num||r.id,r.codigo||r.id]);
 const groups=new Map<string,Offer[]>();
 for(const r of data.rows)groups.set(key(r),[...(groups.get(key(r))||[]),r]);
 const matches=(r:Item,extra='')=>(!m||r.fecha.slice(5,7)===m)&&fold([r.num,r.cliente,r.detalle,extra].join(' ')).includes(fold(q));
 const offers=Array.from(groups.values(),g=>g.sort((a,b)=>b.rev-a.rev||b.id-a.id)[0]).filter(r=>matches(r,r.ot+' '+r.codigo)).sort((a,b)=>b.fecha.localeCompare(a.fecha));
 const orders=data.work.filter(r=>matches(r));
 const sent=orders.filter(r=>r.estado==='PPTO');
 const days=(r:Order)=>Math.floor((Date.parse(today)-Date.parse(r.entrada))/86400000);
 const sets:Record<string,(Offer|Order)[]>={todos:offers,diseno:offers.filter(r=>r.estado===0),curso:offers.filter(r=>r.estado===1),aceptados:offers.filter(r=>[2,7].includes(r.estado)),rechazados:offers.filter(r=>r.estado===3),caducados:offers.filter(r=>r.estado===1&&r.vence&&r.vence<today),ot:offers.filter(r=>r.ot),pto:orders.filter(r=>r.estado==='PTO'),enviados:sent,sin:sent.filter(r=>days(r)>=7),seguimiento:[...sent].sort((a,b)=>Number(b.apto)-Number(a.apto)),programar:orders.filter(r=>r.estado==='PTOA')};
 const list=sets[tab]||[],sel=data.rows.find(r=>r.id===id);
 const sum=(rows:(Offer|Order)[])=>cash(rows.reduce((n,r)=>n+('importe'in r?Number(r.importe||0):0),0));
 const ot=(n:string)=><Link prefetch={false} className="text-blue-800 underline" href={'/servicio-tecnico?vista=expertis&ot='+encodeURIComponent(n)}>{n}</Link>;
 return <section className="adm-area space-y-5">{nav}

 <p className="text-sm text-slate-600">Última revisión por número y cliente del año seleccionado · Importes sin IVA. Las OT se filtran por entrada al estado actual o última modificación si falta el historial.</p>
 {tab==='resumen'?<><div className="space-y-4">{[['Ofertas comerciales','todos','curso','aceptados','rechazados','diseno','caducados','ot'],['Seguimiento de órdenes','pto','enviados','sin','programar','seguimiento']].map(([title,...keys])=><section key={title}><h3 className="mb-3">{title}</h3><div className="adm-tiles grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{keys.map(k=>{const a=sets[k];return <Link prefetch={false} href={href(k)} className={card} key={k}>{tabs[k as keyof typeof tabs]}<strong className="block text-xl">{a.length}</strong>{title==='Ofertas comerciales'?sum(a):'Órdenes de trabajo'}</Link>})}</div></section>)}</div>
 <div className={card}><h3 className="font-bold">Ofertas por mes</h3>{Array.from({length:12},(_,i)=>{const month=String(i+1).padStart(2,'0'),a=offers.filter(r=>r.fecha.slice(5,7)===month);return !m||m===month?<Link prefetch={false} key={month} className="adm-row flex flex-wrap justify-between gap-2 text-sm tabular-nums" href={href('todos',1,0,month)}>{month}/{y}<span>{a.length} ofertas</span>{sum(a)}</Link>:null})}</div></>:<>
 {['sin','enviados','seguimiento'].includes(tab)&&<p className={card}>PPTO indica el estado de la OT. No confirma la entrega del correo. «Sin respuesta» agrupa las OT con al menos 7 días en PPTO, sin comprobar el buzón. Seguimiento automático {data.active===null?'sin verificar':data.active?'activo':'inactivo'} · {sent.filter(r=>r.apto).length} aptas.</p>}
 {sel&&<article className={card}><Link className="float-right underline" href={href(tab,page)}>Cerrar detalle</Link><h3 className="font-bold">{sel.num} · {sel.cliente} · Rev. {sel.rev}</h3>{sel.detalle}<p>{sel.etiqueta} · {fmt(sel.cambio)} · Validez hasta {fmt(sel.vence)} · {cash(sel.importe)}</p>
 Revisiones {groups.get(key(sel))?.map(r=><Link prefetch={false} key={r.id} href={href(tab,page,r.id)} className="mx-2 underline">{r.rev} · {fmt(r.fecha)}</Link>)}
 {data.lines.map(l=><div className="border-t py-2" key={l.id}>{l.concepto} · {l.cantidad} × {cash(l.precio)} · Base {cash(l.base)} · IVA {cash(l.iva)} · Total {cash(l.total)}</div>)}{!data.lines.length&&<p>Sin líneas registradas.</p>}</article>}
 <strong>{tabs[tab]} · {list.length} resultados {list.length>0&&'importe'in list[0]?sum(list):''}</strong>
 <div className={card}>{list.slice((page-1)*30,page*30).map(r=><article className="adm-row text-sm" key={r.id}>
 <div className="flex flex-wrap justify-between gap-2 font-semibold">{'importe'in r?<Link className="text-blue-800 underline" prefetch={false} href={href(tab,page,r.id)}>{r.num} · Rev. {r.rev} · Ver detalle</Link>:ot(r.num)}<span>{r.cliente||'Sin cliente'}</span>{fmt(r.fecha)}{'importe'in r?<span>{r.etiqueta} · {cash(r.importe)}</span>:r.estado}</div>
 {r.detalle} {'importe'in r?<>{r.ot&&ot(r.ot)} {r.situacion} · Vence {fmt(r.vence)}</>:<>{r.entrada&&' · '+days(r)+' días'}{tab==='seguimiento'&&<div className="mt-2 text-blue-900">{r.apto?'Apta':'Fuera del seguimiento automático'} {r.apto&&r.inicio&&<> · Previsión 08:00 Madrid { [2,4,7,14,30].map(d=>fmt(new Date(Date.parse(r.inicio)+86400000*d).toISOString().slice(0,10))).join(' · ')} · {fmt(r.final)}</>}
 <p>{r.eventos.map(e=>e.fecha+' · '+e.estado).join(' / ')||'Sin eventos disponibles'}</p></div>}</>}</article>)}</div>
 {page>1&&<Link className={btn} href={href(tab,page-1)}>Anterior</Link>} {page*30<list.length&&<Link className={btn} href={href(tab,page+1)}>Siguiente</Link>}</>}</section>
}
