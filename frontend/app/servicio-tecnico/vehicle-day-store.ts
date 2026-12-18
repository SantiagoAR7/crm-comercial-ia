import 'server-only';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {mkdirSync} from 'node:fs';

export function dailyFleet<T>(work:(db:DatabaseSync)=>T){
 const root=process.env.HR_PRIVATE_DIR;
 if(!root)throw Error('Almacenamiento privado no disponible');
 const dir=join(root,'vehiculos');
 mkdirSync(dir,{recursive:true,mode:0o700});
 const db=new DatabaseSync(join(dir,'diario.sqlite'));
 try{
 db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS drivers(id TEXT PRIMARY KEY,salt TEXT NOT NULL,hash TEXT NOT NULL,failures INTEGER,retry INTEGER);
      CREATE TABLE IF NOT EXISTS usage(id TEXT PRIMARY KEY,day TEXT NOT NULL,person TEXT NOT NULL,driver TEXT NOT NULL,account TEXT NOT NULL,plate TEXT NOT NULL,created TEXT NOT NULL,front BLOB NOT NULL,extra BLOB, UNIQUE(day,person,plate));
      CREATE INDEX IF NOT EXISTS vehicle_history ON usage(person,created DESC);`);
 return work(db)
 }finally{db.close()}
}
export const normalizePlate=(s:string)=>s.toUpperCase().replace(/[\s-]/g,'');
export function personalHistory(person:string,offset:number){
 return dailyFleet(db=>db.prepare('SELECT id,day,plate,extra IS NOT NULL AS second FROM usage WHERE person=? ORDER BY created DESC LIMIT 21 OFFSET ?').all(person,offset)) as {id:string;day:string;plate:string;second:number}[]
}
