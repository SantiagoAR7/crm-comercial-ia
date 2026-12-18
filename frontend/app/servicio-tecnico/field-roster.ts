import 'server-only';
type Technician = {id:string,name:string,shortName:string};
const staff:Technician[]=JSON.parse(process.env.SERVICE_FIELD_ROSTER_JSON||'[]');
export const roster=new Map(staff.map(t=>[t.id,t.name]));

export function driverKey(value:string){
 return value.trim().replace(/\s+/gu,' ').toLowerCase().normalize('NFD').replace(/\u0301/g,'').normalize('NFC')
}
export function driverId(value:string){
 const matches=staff.filter(t=>driverKey(t.shortName)===driverKey(value));
 return matches.length===1?matches[0].id:''
}
