import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export type User={name:string;manager:boolean;employees:string[]};
export function access(username:string){
  const users=(key:string)=>(process.env[key]||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
  const name=username.toLowerCase(),manager=users('HR_MANAGERS').includes(name),employees=users('HR_EMPLOYEES');
  return name&&(manager||employees.includes(name))?{name,manager,employees}:null;
}
type Row={id:string;owner:string;kind:string;start:string;end:string;status:string;file:number;created:string};
export function database<T>(fn:(db:DatabaseSync)=>T){
  const dir=process.env.HR_PRIVATE_DIR;
  if(!dir)throw Error('Almacenamiento privado sin configurar');
  mkdirSync(dir,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(dir,'personal.sqlite'));
  try{
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,owner TEXT NOT NULL,kind TEXT NOT NULL,start TEXT NOT NULL,end TEXT NOT NULL,status TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP,actor TEXT,decided TEXT,pdf BLOB);
      CREATE UNIQUE INDEX IF NOT EXISTS single_pay ON records(owner,start) WHERE kind='Nomina';`);
    return fn(db);
  }finally{db.close()}
}
export function list(user:User){
  return database(db=>db.prepare('SELECT id,owner,kind,start,end,status,created,pdf IS NOT NULL AS file FROM records WHERE owner=? OR ?=1 ORDER BY created DESC,rowid DESC').all(user.name,Number(user.manager)) as unknown as Row[]);
}
export function download(user:User,id:string){
  return database(db=>db.prepare('SELECT pdf FROM records WHERE id=? AND (owner=? OR ?=1)').get(id,user.name,Number(user.manager))?.pdf as Uint8Array|undefined);
}
function date(s:string){
  return /^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
}
export async function submit(user:User,f:FormData){
  const value=(k:string)=>String(f.get(k)||'').trim();
  const kind=value('kind'),start=value('start'),end=value('end'),owner=value('owner'),id=value('id');
  if(id){
    if(!user.manager||!['Aprobada','Rechazada','Registrada'].includes(kind))return false;
    return database(db=>db.prepare("UPDATE records SET status=?,actor=?,decided=CURRENT_TIMESTAMP WHERE id=? AND status='Pendiente' AND kind=? AND owner<>?").run(kind,user.name,id,kind==='Registrada'?'Incapacidad':'Vacaciones',user.name).changes===1);
  }
  const pay=kind==='Nomina';
  if(pay){
    if(!user.manager||!user.employees.includes(owner)||!date(start+'-01'))return false;
  }else if(!user.employees.includes(user.name)||!['Vacaciones','Incapacidad'].includes(kind)||!date(start)||!date(end)||end<start)return false;
  const file=f.get('pdf');
  let pdf:Buffer|null=null;
  if(file instanceof File&&file.size){
    if(kind==='Vacaciones'||file.size>900000)return false;
    pdf=Buffer.from(await file.arrayBuffer());
    if(pdf.subarray(0,5).toString()!=='%PDF-'||!pdf.subarray(-1024).includes('%%EOF'))return false;
  }
  if(pay&&!pdf)return false;
  return database(db=>db.prepare(`INSERT OR IGNORE INTO records(id,owner,kind,start,end,status,actor,pdf)
    SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM records WHERE owner=? AND kind=? AND status!='Rechazada' AND start<=? AND end>=?)`)
    .run(randomUUID(),pay?owner:user.name,kind,start,pay?start:end,pay?'Disponible':'Pendiente',user.name,pdf,pay?owner:user.name,kind,pay?start:end,start).changes===1);
}
