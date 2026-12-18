import {read,check} from '../expertis';
import {db,user,columns,type Row,type Fields} from '../store';
import {createHash,randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
export async function POST(req:NextRequest){
 const actor=await user();
 if(!req.headers.get('origin')||new URL(req.headers.get('origin')!).host!==req.headers.get('host'))return new Response(null,{status:403});
 const go=(q:string)=>NextResponse.redirect('https://'+req.headers.get('host')+'/heiwa?'+q,303);
 if(Number(req.headers.get('content-length')||0)>5000000)return go('error=pdf');
 const form=await req.formData(),pdf=form.get('pdf'),kind=form.get('kind');
 if(!(pdf instanceof File)||pdf.size>4800000||!['OT','PM'].includes(String(kind)))return go('error=pdf');
 const buf=Buffer.from(await pdf.arrayBuffer());
 if(buf.subarray(0,5).toString()!=='%PDF-')return go('error=pdf');
 const digest=createHash('sha256').update(buf).digest('hex');
 const existing=()=>db(d=>d.prepare('SELECT id FROM cases WHERE digest=?').get(digest)?.id);
 const prev=existing();if(prev)return go('id='+prev+'&msg=duplicado');
 const body=new FormData();body.append('file',pdf,'solicitud.pdf');
 let result:any;
 try{const r=await fetch('http://heiwa-vision-fase1:8080/extract',{method:'POST',body,signal:AbortSignal.timeout(85000)});if(r.ok)result=await r.json()}catch{}
 const a=result?.fields||{};
 const fields:Fields={nombre:a.usuarioFinalNombre,direccion:a.usuarioFinalDireccion,cp:a.usuarioFinalCodigoPostal,ciudad:a.usuarioFinalPoblacion,provincia:a.usuarioFinalProvincia,telefono:a.usuarioFinalTelefono1,email:a.usuarioFinalEmail,interior:a.modeloUnidadInterior,exterior:a.modeloUnidadExterior,ui:a.numeroSerieInterior,ue:a.numeroSerieExterior,problema:a.descripcionAveria,nota:a.descripcionAveria,origen:String(form.get('origen')||'').trim().slice(0,150)};
 for(const k in fields)fields[k]=String(fields[k]||'').trim().slice(0,2000);
 const date=String(a.fechaSolicitud||'').replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1');
 const day=/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))?date:'';
 const reason=!result?'Lectura fallida. Completa los campos manualmente.':result.detectedType!==kind?'Verifica el tipo de solicitud.':result.confidence==='high'?'Formulario leído. Revisa los datos.':'Lectura por OCR. Confirma dirección, modelos y series.';
 const id=randomUUID();
 const data=await read();
 const inserted=db(d=>{

 d.exec('BEGIN IMMEDIATE');
 const result=check(data,fields,day,String(kind),d.prepare('SELECT '+columns+' FROM cases').all() as Row[]);
 fields.activo=result.activo;
 const inserted=d.prepare("INSERT OR IGNORE INTO cases(id,kind,day,stage,fields,digest,pdf) VALUES(?,?,?,?,?,?,?)").run(id,String(kind),day,result.stage,JSON.stringify(fields),digest,buf).changes;
 if(inserted)d.prepare('INSERT INTO events VALUES(?,?,?,?)').run(Date.now(),id,actor,'PDF recibido. '+reason+' '+result.detail+(!day?' Falta la fecha de solicitud.':''));
 d.exec('COMMIT');return inserted});
 return go(inserted?'id='+id:'id='+existing()+'&msg=duplicado')
}
