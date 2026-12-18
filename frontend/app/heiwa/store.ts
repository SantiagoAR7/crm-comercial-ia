import 'server-only';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {portalIdentity} from '../portal/session';
import {redirect} from 'next/navigation';
function root(){
 if(!process.env.HR_PRIVATE_DIR)throw Error('Falta directorio privado');
 const dir=join(process.env.HR_PRIVATE_DIR,'heiwa');
 mkdirSync(dir,{recursive:true,mode:0o700});return dir
}
export async function user(){
 const u=await portalIdentity();
 if(!u?.modules.includes('heiwa'))redirect('/');
 return u.username
}
export async function checkLogin(password:string){
 try{
 const {salt,hash}=JSON.parse(readFileSync(join(root(),'access.json'),'utf8'));
 if(db(d=>d.prepare('SELECT count(*) n FROM attempts WHERE t>?').get(Date.now()-300000)!.n as number)>=12)return false;
 const ok=timingSafeEqual(await promisify(scrypt)(password,salt,64) as Buffer,Buffer.from(hash,'hex'));
 db(d=>{d.prepare('DELETE FROM attempts WHERE t<?').run(Date.now()-300000);if(!ok)d.prepare('INSERT INTO attempts VALUES (?)').run(Date.now())});
 return ok
 }catch{return false}
}
export function db<T>(fn:(d:DatabaseSync)=>T){
 const d=new DatabaseSync(join(root(),'heiwa.sqlite'));
 try{
 d.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS attempts(t INTEGER);
 CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY,kind TEXT,day TEXT,stage TEXT,fields TEXT,ref TEXT UNIQUE,digest TEXT UNIQUE,pdf BLOB,rev INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS events(t INTEGER,id TEXT,actor TEXT,detail TEXT);
 CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,serial TEXT,site TEXT,cp TEXT);`);
 d.prepare("UPDATE cases SET stage=? WHERE stage='Sin activo'").run(stages[1]);
 return fn(d)
 }finally{d.close()}
}
export const labels={nombre:'Usuario final',direccion:'Dirección',cp:'Código postal',ciudad:'Población',provincia:'Provincia',telefono:'Teléfono',email:'Correo',interior:'Modelo interior',exterior:'Modelo exterior',ui:'Serie interior',ue:'Serie exterior',problema:'Descripción de la solicitud',nota:'Observaciones para el operario',activo:'Código de activo',origen:'Referencia de origen'};
export type Fields=Record<string,string>;
export type Row={id:string,kind:string,day:string,stage:string,fields:string,ref:string|null,rev:number,doc:number};
export const stages=['Por revisar','Pendiente de creación de activo','Lista para tramitar','Registrada'];
export const columns='id,kind,day,stage,fields,ref,rev,pdf IS NOT NULL AS doc';
export function normalize(s:string){return s.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ')}
export function suggestion(d:DatabaseSync,f:Fields){
 if(!f.ui||!f.ue||!f.cp||!f.direccion||normalize(f.ui)===normalize(f.ue))return '';
 const rows=d.prepare('SELECT * FROM assets WHERE cp=?').all(f.cp).filter(a=>normalize(String(a.site))===normalize(f.direccion)&&normalize(String(a.serial))===normalize('UI: '+f.ui+' / UE: '+f.ue));
 return rows.length===1?String(rows[0].id):''
}
