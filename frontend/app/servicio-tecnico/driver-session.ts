import 'server-only';
import {cookies} from 'next/headers';

import {serviceCookieName,sign,equals} from '../gestion-estados/session';
import {madridDate} from './service-refrigerant';
import {driverId,driverKey} from './field-roster';


const key='sat_driver';
export async function rememberDriver(name:string){
 const jar=await cookies(),session=jar.get(serviceCookieName)?.value;
 const data=Buffer.from(name).toString('base64url');
 const mac=sign(JSON.stringify([session,madridDate(),data]),'service');
 if(!session||!mac)throw Error('Sesión caducada');
 jar.set(key,data+'.'+mac,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/servicio-tecnico'});
}
export async function currentDriver(){
 const jar=await cookies(),session=jar.get(serviceCookieName)?.value;
 const [data,mac]=(jar.get(key)?.value||'').split('.');
 if(!session||!data||!mac)return null;
 const expected=sign(JSON.stringify([session,madridDate(),data]),'service');
 if(!expected||!equals(mac,expected))return null;
 const name=Buffer.from(data,'base64url').toString();
 return {id:driverId(name)||'N:'+driverKey(name),name}
}
