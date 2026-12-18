import { current } from '../auth';
import { download } from '../store';
export async function GET(request:Request){
 const params=new URL(request.url).searchParams;
 const user=await current(),id=params.get('id');
 const mode=params.get('vista')==='ver'?'inline':'attachment';
 const file=user&&id&&download(user,id);
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(!file)return new Response(null,{status:404,headers});
 return new Response(new Uint8Array(file),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':mode+'; filename="documento.pdf"','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}});
}
