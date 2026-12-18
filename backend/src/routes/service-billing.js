import {createHmac,timingSafeEqual} from 'node:crypto';
import {biQuery} from '../services/bi-sql.js';

export const invoices=`USE xDavofrio;
WITH cob AS (
 SELECT IDFactura,COUNT(*) cuotas,
 SUM(CASE WHEN Situacion IN (0,1,2,3,4,6,7,13,14) THEN ImpVencimiento ELSE 0 END) saldo,
 SUM(CASE WHEN Situacion IN (0,1,2,3,4,6,7,13,14) AND FechaVencimiento<CONVERT(date,GETDATE()) THEN ImpVencimiento ELSE 0 END) vencido,
 MIN(CASE WHEN Situacion IN (0,1,2,3,4,6,7,13,14) THEN FechaVencimiento END) vence,
 SUM(CASE WHEN Situacion=5 THEN 0 ELSE 1 END) abiertas,
 SUM(CASE WHEN Situacion NOT IN (0,1,2,3,4,5,6,7,12,13,14) OR Situacion IS NULL THEN 1 ELSE 0 END) dudosas,
 SUM(CASE WHEN Situacion=12 THEN 1 ELSE 0 END) compensadas,
 SUM(ImpVencimiento) previsto
 FROM dbo.tbCobro GROUP BY IDFactura
)
SELECT f.IDFactura id,f.NFactura numero,CONVERT(char(10),f.FechaFactura,23) fecha,
 COALESCE(NULLIF(c.RazonSocial,''),c.DescCliente,f.IDClienteInicial) cliente,
 f.BaseImponible base,f.ImpIva iva,f.ImpTotal total,co.saldo,co.vencido,co.abiertas,co.cuotas,co.dudosas,co.compensadas,co.previsto,
 CONVERT(char(10),co.vence,23) vence
FROM dbo.tbFacturaVentaCabecera f
LEFT JOIN dbo.tbMaestroCliente c ON c.IDCliente=f.IDClienteInicial
LEFT JOIN cob co ON co.IDFactura=f.IDFactura
WHERE f.FechaFactura>=DATEFROMPARTS(@y,1,1) AND f.FechaFactura<DATEFROMPARTS(@y+1,1,1) AND f.IDMoneda='EUR'
ORDER BY f.FechaFactura DESC,f.IDFactura DESC`;
export const links=`USE xDavofrio;
SELECT DISTINCT f.IDFactura id,o.NROT ot FROM dbo.tbFacturaVentaCabecera f
JOIN dbo.tbFacturaVentaLinea l ON l.IDFactura=f.IDFactura
JOIN dbo.tbMntoOT o ON o.IDOT=l.IdOT
WHERE f.FechaFactura>=DATEFROMPARTS(@y,1,1) AND f.FechaFactura<DATEFROMPARTS(@y+1,1,1)`;
export const orders=`USE xDavofrio;
SELECT o.IDOT id,o.NROT numero,coalesce(nullif(c.RazonSocial,''),c.DescCliente,o.IDCliente) cliente,
 o.Facturable facturable,e.DescEstadoOT estado,t.DescTipoOT tipo,
 CONVERT(char(10),d.fecha,23) fecha,DATEDIFF(day,d.fecha,GETDATE()) dias
FROM dbo.tbMntoOT o
LEFT JOIN dbo.tbMaestroCliente c ON c.IDCliente=o.IDCliente
LEFT JOIN dbo.tbMntoOTEstado e ON e.IDEstadoOT=o.IDEstadoOT
LEFT JOIN dbo.tbMntoOTTipo t ON t.IDTipoOT=o.IDTipoOT
CROSS APPLY (SELECT COALESCE(o.FechaCierre,o.FechaFinalizacion,o.FechaRealizacion,o.FechaModificacionAudi) fecha) d
WHERE d.fecha>=DATEFROMPARTS(@y,1,1) AND d.fecha<DATEFROMPARTS(@y+1,1,1)
AND o.IDEstadoOT IN ('CE','TER','FAC','TRE') AND o.EstadoFactura=0 AND o.FechaFacturacion IS NULL
AND ISNULL(o.DescOT,'') NOT LIKE '%PRUEBA%'
AND NOT EXISTS(SELECT 1 FROM dbo.tbFacturaVentaLinea l WHERE l.IdOT=o.IDOT)
ORDER BY d.fecha DESC,o.IDOT DESC`;
export const history=`USE xDavofrio;
SELECT YEAR(FechaFactura) anio,MONTH(FechaFactura) mes,SUM(ImpTotal) total,SUM(BaseImponible) base,COUNT(*) cantidad
FROM dbo.tbFacturaVentaCabecera WHERE FechaFactura>=DATEFROMPARTS(@y-1,1,1) AND FechaFactura<DATEFROMPARTS(@y+1,1,1)
 AND IDMoneda='EUR' GROUP BY YEAR(FechaFactura),MONTH(FechaFactura)`;
const cache=new Map();
export async function billing(req,res){
 res.set('Cache-Control','private, no-store');
 const y=Number(req.query.year), time=req.get('x-service-time')||'', mac=req.get('x-service-signature')||'',secret=process.env.SERVICE_DELIVERY_SECRET;
 if(!secret||secret.length<32||!Number.isInteger(y)||y<2000||y>new Date().getFullYear()+1||!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>60000||!/^[a-f0-9]{64}$/.test(mac)||!timingSafeEqual(createHmac('sha256',secret).update('billing:'+time+':'+y).digest(),Buffer.from(mac,'hex')))return res.sendStatus(401);
 try{
  if(cache.get(y)?.until>Date.now())return res.json(cache.get(y).data);
  const [rows,refs,work,months]=await Promise.all([invoices,links,orders,history].map(q=>biQuery(q,{y})));
  const byId=new Map();
  for(const r of refs){if(!byId.has(r.id))byId.set(r.id,[]);byId.get(r.id).push(r.ot)}
  const data={rows:rows.map(r=>({...r,ots:byId.get(r.id)||[]})),work,months,asOf:new Date().toISOString()};
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(y,{until:Date.now()+60000,data});return res.json(data);
 }catch(e){console.error('Consulta facturación SAT',e.code);return res.sendStatus(503)}
}
