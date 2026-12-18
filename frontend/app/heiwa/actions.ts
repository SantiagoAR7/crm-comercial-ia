'use server';
import {read,check} from './expertis';
import {db,user,labels,type Fields,type Row,columns,stages} from './store';
import {redirect} from 'next/navigation';
export async function update(form:FormData){
 const actor=await user(),get=(k:string)=>String(form.get(k)||'').trim().slice(0,2000);
 const id=get('id'),rev=Number(get('rev')),kind=get('kind'),day=get('day'),stage=get('stage');
 const f:Fields=Object.fromEntries(Object.keys(labels).map(k=>[k,get(k)]));
 f.activo=f.activo.toUpperCase();
 const url='/heiwa?id='+encodeURIComponent(id);
 if(!['OT','PM'].includes(kind)||!stages.slice(0,3).includes(stage)||day&&(!/^\d{4}-\d\d-\d\d$/.test(day)||!isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day))redirect(url+'&error=datos');
 if(stage===stages[2]&&(!day||!/^\d{5}$/.test(f.cp)||!f.nombre||!f.direccion||!f.ciudad||!f.provincia||!f.problema||!f.ui||!f.ue||!f.interior||!f.exterior||f.ui.toUpperCase()===f.ue.toUpperCase()||!get('validado')))redirect(url+'&error=datos');
 const data=await read();
 const ok=db(d=>{
 d.exec('BEGIN IMMEDIATE');
 const old=d.prepare('SELECT fields,stage FROM cases WHERE id=? AND rev=? AND ref IS NULL').get(id,rev);
 if(!old){d.exec('ROLLBACK');return false}
 const result=check(data,f,day,kind,d.prepare('SELECT '+columns+' FROM cases WHERE id<>?').all(id) as Row[]);
 f.activo=result.activo;
 const next=stage===stages[2]&&result.activo?stage:result.stage;
 const previous=JSON.parse(String(old.fields));
 const changed=Object.entries(labels).filter(([k])=>f[k]!==previous[k]).map(([,v])=>v);
 d.prepare('UPDATE cases SET kind=?,day=?,stage=?,fields=?,rev=rev+1 WHERE id=?').run(kind,day,next,JSON.stringify(f),id);
 d.prepare('INSERT INTO events VALUES(?,?,?,?)').run(Date.now(),id,actor,[next,next===stages[2]?'Validada por '+actor+'. Sin envío a Expertis.':result.detail,...changed].join(' · '));
 d.exec('COMMIT');return true});
 redirect(url+(ok?'&msg=guardado':'&error=conflicto'))
}
