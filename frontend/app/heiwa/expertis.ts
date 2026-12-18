import {createHmac} from 'node:crypto';
import {normalize,stages,type Fields,type Row} from './store';
type Asset={id:string,site:string,cp:string,serial:string,alt:string,blocked:boolean,retired:string,nombre:string,ciudad:string,provincia:string};
type Data={assets:Asset[],orders:{ref:string,activo:string,tipo:string,dia:string,titulo:string,problema:string}[]};
export async function read():Promise<Data|null>{
 const key=process.env.SERVICE_DELIVERY_SECRET,t=String(Date.now());
 if(!key)return null;
 try{
 const url=new URL('/api/service-expertis/heiwa',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'x-service-time':t,'x-service-signature':createHmac('sha256',key).update('heiwa:'+t).digest('hex')}});
 if(r.ok){const data=await r.json();if(Array.isArray(data.assets)&&Array.isArray(data.orders))return data}
 }catch{}
 return null
}
const norm=(v:unknown)=>normalize(String(v??''));
const serial=(v:unknown)=>norm(v).replace(/\s/g,'');
export function check(data:Data|null,f:Fields,day:string,kind:string,others:Row[]){
 const review=(detail:string)=>({stage:stages[0],activo:'',detail});
 if(!data)return review('Expertis no disponible. Guarda de nuevo para reintentar.');
 const ui=serial(f.ui),ue=serial(f.ue);
 if(!ui||!ue||ui===ue||!f.direccion||!/^\d{5}$/.test(f.cp))return review('Revisa las dos series, dirección y código postal.');
 const dup=others.some(r=>{
 const x=JSON.parse(r.fields);
 return (f.origen&&norm(x.origen)===norm(f.origen))||(day&&day===r.day&&r.kind===kind&&serial(x.ui)===ui&&serial(x.ue)===ue)
 });
 if(dup)return review('Posible duplicado por referencia o por fecha, tipo y series. Revisa las solicitudes.');
 const site=(a:Asset)=>norm(a.site)===norm(f.direccion)&&norm(a.cp)===f.cp;
 const matches=data.assets.filter(a=>[a.serial,a.alt].some(s=>serial(s).includes(ui)||serial(s).includes(ue)));
 if(!matches.length){
 if(!data.assets.length||data.assets.some(site))return review('No se han podido confirmar las series. Revisa la instalación en Expertis.');
 return {stage:stages[1],activo:'',detail:'Sin coincidencias por serie ni ubicación en HEIWA. Alta pendiente, sin envío.'}
 }
 const a=matches[0];
 if(matches.length!==1||!site(a)||![a.serial,a.alt].some(s=>serial(s)==='UI:'+ui+'/UE:'+ue)||a.blocked||a.retired||!/^ACT\d+$/.test(a.id))return review('Coincidencia parcial, múltiple o no disponible. Comprueba las series y la ubicación en Expertis.');
 const prior=data.orders.find(o=>o.activo===a.id&&day&&o.dia===day);
 if(prior)return review('Posible duplicado en Expertis, misma fecha y activo que '+prior.ref+'.');
 return {stage:stages[0],activo:a.id,detail:'Activo '+a.id+' confirmado por series y ubicación. Revisa la ficha antes de validarla.'}
}
export function history(data:Data,local:Row[]):Row[]{
 const saved=new Map(local.map(r=>[r.ref,r]));
 return data.orders.map(o=>{
 const a=data.assets.find(x=>x.id===o.activo),r=saved.get(o.ref);
 const f={...JSON.parse(r?.fields||'{}'),nombre:a?.nombre,direccion:a?.site,cp:a?.cp,ciudad:a?.ciudad,provincia:a?.provincia,activo:o.activo,origen:o.titulo,problema:o.problema||o.titulo,serie:a?.serial};
 const reference=/^HW(\d{2})-(OT|PM)\d{3}$/.exec(o.ref);
 const kind=reference&&Number(reference[1])>=27?reference[2]:
   (String(o.tipo)==='4'||(process.env.HEIWA_LEGACY_PM_REFS||'').split(',').includes(o.ref)?'PM':'OT');
 return {id:r?.id||'hw-'+o.ref,ref:o.ref,doc:r?.doc||0,rev:0,kind,day:o.dia||'',stage:stages[3],fields:JSON.stringify(f)}
 })
}
