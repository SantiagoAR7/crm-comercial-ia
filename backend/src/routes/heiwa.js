import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';
export async function heiwa(req,res){
 const t=req.get('x-service-time')||'',sig=req.get('x-service-signature')||'',key=process.env.SERVICE_DELIVERY_SECRET;
 if(!key||!/^\d{13}$/.test(t)||Math.abs(Date.now()-Number(t))>60000||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sig,'hex'),createHmac('sha256',key).update('heiwa:'+t).digest()))return res.sendStatus(403);
 res.set('Cache-Control','private, no-store');
 try{
 const client=process.env.HEIWA_CLIENT_ID;
 if(!client)return res.sendStatus(503);
 const assets=await biQuery(`use xDavofrio; select IDActivo id,Ubicacion site,CodPostalActivo cp,NSerieFabricante serial,NSerie alt,Bloqueado blocked,FechaBaja retired,DescActivo nombre,PoblacionActivo ciudad,ProvinciaActivo provincia from dbo.tbMaestroActivo where IDCliente=@client`,{client});
 const orders=await biQuery(`use xDavofrio; select NROT ref,IDActivo activo,IDTipoOT tipo,convert(char(10),FechaSolicitud,23) dia,convert(nvarchar(250),DescOT) titulo,convert(nvarchar(2000),DescProblema) problema from dbo.tbMntoOT where IDContador='HW' and IDCliente=@client order by FechaSolicitud desc`,{client});
 res.json({assets,orders});
 }catch{res.sendStatus(503)}
}
