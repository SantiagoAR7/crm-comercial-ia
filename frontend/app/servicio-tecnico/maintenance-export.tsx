'use client';
export default function ExportGas({rows,headers}:{rows:string[][],headers:string[]}){
 function download(){
 const lines=[headers,...rows];
 const csv=lines.map(row=>row.map(s=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"').join(';')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));a.download='refrigerantes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 return <button className="font-semibold text-blue-900 underline" onClick={download}>Exportar selección CSV</button>
}
