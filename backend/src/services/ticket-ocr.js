export function normalizeTicketOcr(parsed, alias) {
  const data={};
  for(const key of ['ticket_date','establishment','cif_nif','amount','currency','category','payment_method','document_type']){
    const value=parsed?.[key];if(value!==null&&value!==undefined&&['string','number'].includes(typeof value))data[key]=String(value);
  }
  if(data.ticket_date&&!/^\d{4}-\d{2}-\d{2}$/.test(data.ticket_date))delete data.ticket_date;
  const money=value=>{if(value===null||value===undefined||value==='')return null;const n=Number(typeof value==='string'?value.replace(',','.'):value);return Number.isFinite(n)&&n>=0?n:null;};
  const amount=money(data.amount);
  if(amount!==null&&amount>0)data.amount=amount.toFixed(2);else delete data.amount;
  if(data.currency)data.currency=data.currency.trim().toUpperCase();
  if(!['Pago con tarjeta','Pago en efectivo'].includes(data.payment_method))delete data.payment_method;
  if(alias==='Pagos Tarjeta')data.payment_method='Pago con tarjeta';
  if(!['Aparcamientos','Combustible','Revisión','Supermercados','Autopista','Comidas','Varios'].includes(data.category))delete data.category;
  const warnings=[];let checks=0;
  const compare=(value,label)=>{if(value!==null&&amount!==null){checks++;if(Math.abs(value-amount)>0.03)warnings.push(label);}};
  const net=money(parsed?.total_net),tax=money(parsed?.total_tax);
  if(net!==null&&tax!==null)compare(net+tax,'La base y los impuestos no coinciden con el total leído.');
  compare(money(parsed?.payment_amount),'El justificante de pago no coincide con el total leído.');
  if(Array.isArray(parsed?.line_totals)&&parsed.line_totals.length&&parsed.line_totals.every(v=>money(v)!==null))compare(parsed.line_totals.reduce((sum,v)=>sum+money(v),0),'La suma de los artículos no coincide con el total leído.');
  if(!data.amount)warnings.push('No se pudo leer un importe válido.');
  if(parsed?.amount_uncertain===true)warnings.push('El total de la imagen es dudoso.');
  if(!checks)warnings.push('No se pudo contrastar el total con el desglose o el justificante de pago.');
  if(warnings.length)data.amount_warning=warnings.join(' ')+' Revisa y confirma el importe con la foto original.';
  if(typeof parsed?.amount_evidence==='string')data.amount_evidence=parsed.amount_evidence.slice(0,500);
  return data;
}
