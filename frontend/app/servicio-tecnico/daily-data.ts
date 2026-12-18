import 'server-only';
import {createHmac} from 'node:crypto';
export type Row={evento:string,asignado:string,materiales:number,gastos:number,facturar:number,num:string,solicitud:string,estado:string,codigo:string,tipo:string,cliente:string,localidad:string,equipo:string,detalle:string,responsable:string,cierre:string,partes:number,operario:string,tecnico:string,fecha:string,tiempo:number,unidad:number};
export async function load(start:string,end:string,kind:string):Promise<Row[]>{
 const t=String(Date.now()),key=process.env.SERVICE_DELIVERY_SECRET;
 if(!key)throw Error();
 const u=new URL('/api/service-expertis/diaria',process.env.WORKFLOW_INTERNAL_API_URL||'http://crm-api:4000');
 u.search=new URLSearchParams({start,end,kind}).toString();
 const sig=createHmac('sha256',key).update(['daily',t,start,end,kind].join(':')).digest('hex');
 const res=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(25000),headers:{'x-service-time':t,'x-service-signature':sig}});
 if(!res.ok)throw Error();
 return res.json();
}
