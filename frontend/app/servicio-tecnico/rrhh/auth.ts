import { getServiceAccess } from '../service-access';
import type { User } from './store';
export async function current():Promise<User|null>{
 const service=await getServiceAccess();
 if(service?.role==='admin')return {name:'administracion',manager:true,employees:['piloto-tecnico1']};
 if(service?.role!=='technician'||service.account.username.toLowerCase()!=='tecnico1')return null;
 return {name:'piloto-tecnico1',manager:false,employees:['piloto-tecnico1']};
}
