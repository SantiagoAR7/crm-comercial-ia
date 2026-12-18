import {Heading,Controls} from './admin-kit';
import Link from 'next/link';
import {createHmac} from 'node:crypto';
import {getServiceAccess} from './service-access';
import {ServiceBillingQueue} from './service-billing-view';

type Row={id:number;numero:string;fecha:string;cliente:string;ots:string[];base:number;iva:number;total:number;saldo:number;vencido:number;vence:string;abiertas:number;cuotas:number;compensadas:number;dudosas:number;previsto:number};
type Work={id:number;numero:string;fecha:string;cliente:string;facturable:boolean;estado:string;tipo:string;dias:number};
type Report={rows:Row[];work:Work[];months:{anio:number;mes:number;total:number;base:number;cantidad:number}[];asOf:string};
const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
const cash=(n:number)=>n==null?'—':eur.format(n);
const fmt=(d:string)=>d?d.split('-').reverse().join('/'):'—';
const tabs={resumen:'Resumen',facturas:'Facturas',pendiente:'Por facturar',cobros:'Pendientes de cobro',vencidas:'Vencidas',cobradas:'Cobradas',exentas:'No facturables',revision:'Revisar cobros',partes:'Partes del CRM'};
const states={cobradas:'Cobrada',vencidas:'Vencida',cobros:'Pendiente',revision:'Revisar',compensada:'Compensada'};
function status(r:Row):keyof typeof states{
 if(!r.cuotas||r.dudosas||Math.abs(r.previsto-r.total)>.02)return 'revision';
 if(!r.abiertas)return 'cobradas';
 if(r.compensadas===r.abiertas)return 'compensada';
 if(r.saldo<=0)return 'revision';
 return r.vencido>0?'vencidas':'cobros';
}
const card='rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const btn='rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50';
const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function load(year:number):Promise<Report>{
 const time=String(Date.now()),secret=process.env.SERVICE_DELIVERY_SECRET;
 if(!secret)throw Error();
 const url=new URL('/api/service-expertis/facturacion',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 url.searchParams.set('year',String(year));
 const signature=createHmac('sha256',secret).update('billing:'+time+':'+year).digest('hex');
 const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(24000),headers:{'x-service-time':time,'x-service-signature':signature}});
 if(!res.ok)throw Error();
 return res.json();
}
export default async function BillingReader({params:p}:{params:Record<string,string|undefined>}){
 if((await getServiceAccess())?.role!=='admin')return null;
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'}),current=Number(today.slice(0,4));
 const y=Number(p.anio)>=2000&&Number(p.anio)<=current&&Number.isInteger(Number(p.anio))?Number(p.anio):current;
 const tab=Object.keys(tabs).find(k=>k===p.lista) as keyof typeof tabs|undefined||'resumen';
 const m=/^(0[1-9]|1[012])$/.test(p.mes||'')?p.mes!:'';
 const q=String(p.buscar||'').trim().slice(0,100);
 const href=(key:string,page=1,month=m,search=q)=>'/servicio-tecnico?'+new URLSearchParams({vista:'facturacion',lista:key,anio:String(y),mes:month,buscar:search,paginaFacturacion:String(page)});
 const data=await load(y).catch(()=>null);
 const nav=<><Heading view="facturacion" note={'Expertis · Solo lectura '+(data?new Date(data.asOf).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid'}):'')}/><Controls view="facturacion" tabs={tabs} tab={tab} y={y} m={m} q={q} reset={href(tab,1,'','')}/></>;
 if(tab==='partes')return <div className="adm-area space-y-5">{nav}<Link href="/servicio-tecnico?vista=presupuestos&estado=Aceptado" className="block text-blue-800 underline">Consultar presupuestos aceptados</Link><ServiceBillingQueue page={p.paginaFacturacion}/></div>;
 if(!data)return <div className="space-y-4">{nav}<p role="alert" className={card}>Expertis no ha respondido. Actualiza para volver a consultar.</p></div>;
 const match=(r:Row|Work)=>(!m||r.fecha.slice(5,7)===m)&&(!q||fold([r.numero,r.cliente,'ots' in r?r.ots.join(' '):r.tipo].join(' ')).includes(fold(q)));
 const rows=data.rows.filter(match),work=data.work.filter(match),todo=work.filter(r=>r.facturable);
 const unpaid=rows.filter(r=>['vencidas','cobros'].includes(status(r)));
 const sum=(rs:Row[],k:'total'|'base'|'iva'|'saldo'|'vencido')=>cash(rs.reduce((t,r)=>t+Math.round(r[k]*100),0)/100);
 const isWork=tab==='pendiente'||tab==='exentas';
 const filtered=tab==='cobros'?unpaid:rows.filter(r=>tab==='facturas'||tab==='resumen'||status(r)===tab);
 const jobs=tab==='pendiente'?todo:work.filter(r=>r.facturable===false);
 const size=isWork?jobs.length:filtered.length,last=Math.max(1,Math.ceil(size/25)),page=Math.min(last,Math.max(1,parseInt(p.paginaFacturacion||'1')||1)),start=(page-1)*25;
 const months=Array.from({length:12},(_,i)=>new Date(2020,i,1).toLocaleString('es-ES',{month:'long'}));
 const ot=(n:string)=><Link key={n} className="mr-2 whitespace-nowrap text-blue-800 underline" href={'/servicio-tecnico?vista=expertis&ot='+encodeURIComponent(n)} prefetch={false}>{n}</Link>;
 const titles=isWork?['OT','Cliente','Tipo','Estado','Fecha','Días']:['Factura','Emisión','Cliente y OT','Base','IVA','Total',tab==='vencidas'?'Vencido':'Pendiente','Vencimiento','Estado'];
 const cards=[['Facturado',sum(rows,'total'),'facturas'],['Pendiente de cobro',sum(unpaid,'saldo'),'cobros'],['Importe vencido',sum(unpaid,'vencido'),'vencidas'],['OT por revisar',String(todo.length),'pendiente']];
 const comparison=(year:number,i:number)=>data.months.find(t=>t.anio===year&&t.mes===i+1);
 return <div className="adm-area space-y-5">{nav}

 <div className="adm-tiles grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label,value,key])=><Link key={key} href={href(key)} prefetch={false} className={card+' hover:border-blue-400'}><span className="text-sm text-slate-600">{label}</span><strong className="mt-2 block text-xl tabular-nums text-blue-950">{value}</strong></Link>)}</div>
 <p className="text-sm text-slate-600">Ventas en euros por fecha de emisión. El pendiente incluye los vencidos. Las OT se filtran por fecha de cierre, finalización, realización o última modificación.</p>
 {tab==='resumen'&&<section className={card}><h2 className="text-lg font-bold">Facturación mensual · Todas las ventas</h2>
 <p className="my-3 text-sm">Base del filtro {sum(rows,'base')} · IVA {sum(rows,'iva')} · {rows.length} facturas</p>
 <div className="grid grid-cols-[1fr_30%_30%] px-3 gap-x-2 gap-y-2 text-right text-sm tabular-nums"><strong className="text-left">Mes</strong><strong>{y}</strong><strong>{y-1}</strong></div>
 {months.map((name,i)=>{const a=comparison(y,i),b=comparison(y-1,i);return <Link prefetch={false} key={i} href={href('facturas',1,String(i+1).padStart(2,'0'),'')} className="grid grid-cols-[1fr_30%_30%] gap-2 adm-row text-right text-sm tabular-nums hover:bg-blue-50"><span className="text-left capitalize text-blue-900">{name}</span><strong>{a?cash(a.total):'—'}</strong><span>{b?cash(b.total):'—'}</span></Link>})}
 <div className="mt-3 grid grid-cols-[1fr_30%_30%] gap-2 text-right text-sm font-bold"><span className="text-left">Total anual</span>{[y,y-1].map(year=><span key={year}>{cash(data.months.filter(x=>x.anio===year).reduce((s,x)=>s+x.total,0))}</span>)}</div></section>}
 <section className={card}><h2 className="font-bold">{tab==='resumen'?'Últimas facturas':tabs[tab]} · {size}</h2>
 {isWork&&<p className="my-2 text-sm text-slate-600">OT cerradas, terminadas, realizadas o en estado Facturar, sin factura vinculada. La marca de Expertis determina si son facturables. El importe requiere revisión.</p>}
 {tab==='revision'&&<p className="my-2 text-sm">Faltan vencimientos o sus importes y estados no permiten confirmar el saldo.</p>}
 <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm tabular-nums"><thead className="bg-slate-100"><tr>{titles.map(t=><th key={t} className="whitespace-nowrap p-3">{t}</th>)}</tr></thead>
 <tbody className="divide-y [&_td]:p-3">{isWork?jobs.slice(start,start+25).map(r=><tr key={r.id}><td>{ot(r.numero)}</td><td>{r.cliente}</td><td>{r.tipo}</td><td>{r.estado}</td><td>{fmt(r.fecha)}</td><td>{r.dias}</td></tr>):filtered.slice(start,start+25).map(r=><tr key={r.id}><td className="font-semibold">{r.numero}</td><td>{fmt(r.fecha)}</td><td className="min-w-52">{r.cliente}<div>{r.ots.map(ot)}</div></td>{[r.base,r.iva,r.total].map((v,i)=><td key={i} className="whitespace-nowrap">{cash(v)}</td>)}<td>{status(r)==='revision'?'—':cash(tab==='vencidas'?r.vencido:r.saldo)}</td><td>{fmt(r.vence)}</td><td className={status(r)==='vencidas'?'text-red-700':status(r)==='cobradas'?'text-green-800':'text-blue-900'}>{states[status(r)]}</td></tr>)}</tbody></table></div>
 {!size&&<p className="py-5">Sin resultados para estos filtros.</p>}
 {last>1&&<div className="mt-4 flex items-center justify-between text-sm">{page>1?<Link className={btn} href={href(tab,page-1)}>Anterior</Link>:<span/>}Página {page} de {last}{page<last?<Link className={btn} href={href(tab,page+1)}>Siguiente</Link>:<span/>}</div>}
 </section></div>
}
