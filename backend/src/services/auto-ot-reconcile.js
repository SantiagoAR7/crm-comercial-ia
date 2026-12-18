import {autoOtInbox,recordInbox} from './auto-ot-inbox.js';
import {recordAutoOts} from './auto-ot-store.js';
import {expertisDateToIso} from './auto-ot-reader.js';
import {biQuery} from './bi-sql.js';

export function reference(value) {
  return String(value||'').toUpperCase().trim().replace(/^HITACHI[\s|:-]+/,'').match(/^OT\d{5,12}$/)?.[0];
}

export async function reconcileHitachi(dry=false) {
  const pending=(await autoOtInbox()).filter(x=>x.origin==='HITACHI'&&!x.NROT&&!x.IDOT&&!x.isTest&&reference(x.externalReference));
  const refs=[...new Set(pending.map(x=>reference(x.externalReference)))];
  if (!refs.length) return [];
  const matches=[];
  for(let i=0;i<refs.length;i+=100){
    const batch=refs.slice(i,i+100);
    const args=Object.fromEntries(batch.map((ref,j)=>['ref'+j,ref]));
    matches.push(...await biQuery(`SELECT o.IDOT,o.NROT,o.RefPedidoCliente,o.IDActivo,o.IDCliente,o.FechaCreacionAudi,
      a.DescActivo,a.NSerie,a.NSerieFabricante,COALESCE(NULLIF(c.RazonSocial,''),c.DescCliente) ClienteNombre
      FROM xDavofrio.dbo.tbMntoOT o LEFT JOIN xDavofrio.dbo.tbMaestroActivo a ON a.IDActivo=o.IDActivo
      LEFT JOIN xDavofrio.dbo.tbMaestroCliente c ON c.IDCliente=o.IDCliente
      WHERE o.RefPedidoCliente IN (${Object.keys(args).map(k=>'@'+k).join(',')})`,args));
  }
  const changes=[],at=new Date().toISOString();
  for(const x of pending){
    const ref=reference(x.externalReference);
    const rows=matches.filter(o=>reference(o.RefPedidoCliente)===ref);
    if(!rows.length)continue;
    const o=rows[0];
    const valid=rows.length===1 && /^OT\d{2}-\d{4,}$/.test(o.NROT)&&o.IDActivo&&Number(o.IDOT)>0&&(!x.asset?.id||x.asset.id===o.IDActivo);
    const reason=valid?'':'Revisar referencia '+ref+' en Expertis: '+rows.map(r=>r.NROT).join(', ');
    if(!valid&&x.status==='review'&&x.reason===reason)continue;
    const linked=valid?{IDOT:String(o.IDOT),NROT:o.NROT,verifiedBy:'expertis_sql',verifiedAt:at,
      createdAt:expertisDateToIso(o.FechaCreacionAudi),externalRequestId:'HITACHI|'+ref,
      asset:{...x.asset,id:o.IDActivo,description:o.DescActivo,serial:o.NSerieFabricante||o.NSerie||x.asset.serial},
      client:{...x.client,id:o.IDCliente,name:o.ClienteNombre}}:{};
    changes.push({...x,...linked,externalReference:ref,status:valid?'created':'review',reason,updatedAt:at,
      events:[...x.events,{key:'ref:'+ref+':'+(linked.NROT||'review'),type:valid?'verified':'review',at,message:reason||'OT existente vinculada por RefPedidoCliente: '+o.NROT}]});
  }
  if(!dry&&changes.length){
    await recordAutoOts(changes.filter(x=>x.NROT));
    await recordInbox(changes);
  }
  return changes.map(x=>[x.externalReference,x.NROT,x.status]);
}
