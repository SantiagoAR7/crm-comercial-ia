import {db,user} from '../store';
export async function GET(req:Request){
 await user();const q=new URL(req.url).searchParams;
 const pdf=db(d=>d.prepare('SELECT pdf FROM cases WHERE id=?').get(q.get('id')||'')?.pdf);
 if(!(pdf instanceof Uint8Array))return new Response(null,{status:404});
 return new Response(Buffer.from(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':(q.has('descargar')?'attachment':'inline')+'; filename="HEIWA.pdf"','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"frame-ancestors 'self'"}})
}
