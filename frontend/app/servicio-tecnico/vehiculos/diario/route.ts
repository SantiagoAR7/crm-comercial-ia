import {currentDriver} from '../../driver-session';
import {dailyFleet} from '../../vehicle-day-store';
import {getServiceAccess} from '../../service-access';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
 const access=await getServiceAccess();
 const person=access?.role==='technician'?await currentDriver():null;
 if(!access||(access.role==='technician'&&!person))return new Response(null,{status:403,headers});
 const p=new URL(request.url).searchParams;
 const row=dailyFleet(db=>db.prepare('SELECT '+(p.get('foto')==='2'?'extra':'front')+' AS photo FROM usage WHERE id=?'+(person?' AND person=?':'')).get(p.get('id'),...(person?[person.id]:[])));
 if(!row?.photo)return new Response(null,{status:404,headers});
 return new Response(new Uint8Array(row.photo as Uint8Array),{headers:{...headers,'Content-Type':'image/jpeg','Content-Disposition':'inline'}})
}
