'use server';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {redirect} from 'next/navigation';
import {dailyFleet,normalizePlate} from './vehicle-day-store';
import {getServiceAccess} from './service-access';
import {madridDate} from './service-refrigerant';
import {currentDriver} from './driver-session';

async function jpeg(f:FormDataEntryValue|null){
 if(!(f instanceof File)||!f.size||f.size>450000||f.type!=='image/jpeg')return null;
 try{
 const image=sharp(Buffer.from(await f.arrayBuffer()),{limitInputPixels:5000000});
 if((await image.metadata()).format!=='jpeg')return null;
 return await image.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer()
 }catch{return null}
}
export async function registerVehicleDay(_:string,form:FormData){
 const access=await getServiceAccess();
 if(access?.role!=='technician')return 'Solo los técnicos pueden registrar vehículos.';
 const day=madridDate();
 const person=await currentDriver();
 const driver=person?.name;
 if(!person||!driver||driver!==form.get('dayName'))return 'El nombre de la jornada cambió. Actualiza la página.';
 const plate=normalizePlate(String(form.get('plate')||''));
 if(! /^(?=.*[0-9])[A-Z0-9]{4,12}$/.test(plate))return 'Revisa la matrícula.';
 const photos=form.getAll('photos');
 if(photos.length<1||photos.length>2)return 'Adjunta una o dos fotos.';
 const [front,extra]=await Promise.all(photos.map(jpeg));
 if(!front||(photos.length===2&&!extra))return 'No se pudo leer la foto. Selecciona otra imagen.';
 if(extra&&front.equals(extra))return 'Las dos fotos son iguales. Quita una o elige otra.';
 if(day!==madridDate())return 'Ha cambiado el día. Actualiza la página.';
 try{
 const saved=dailyFleet(db=>db.prepare('INSERT INTO usage VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(day,person,plate) DO NOTHING').run(randomUUID(),day,person.id,driver,access.account.username,plate,new Date().toISOString(),front,extra||null));
 if(!saved.changes)return 'Ya registraste esta matrícula hoy. Puedes registrar otro vehículo si has cambiado de coche.';
 }catch{return 'No se ha podido guardar. Vuelve a intentarlo.'}
 redirect('/servicio-tecnico?vista=vehiculos&resultado=diario')
}
