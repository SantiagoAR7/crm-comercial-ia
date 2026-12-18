'use client';
import {useActionState,useState} from 'react';
import {registerVehicleDay} from './vehicle-day-actions';


function Photo({index,onChange}:{index:number,onChange:(ok:boolean,busy:boolean)=>void}){
 const [preview,setPreview]=useState(''),[error,setError]=useState(false);
 return <div><label className="block font-semibold">Foto {index+1} · {index?'Opcional':'Obligatoria'}
 <input className="my-2 block w-full text-sm" type="file" name={'image'+index} accept="image/*" required={!index} onChange={async e=>{
 const input=e.currentTarget,f=input.files?.[0];
 setError(false);setPreview('');onChange(false,!!f);
 if(!f)return;
 input.disabled=true;
 try{
 const img=await createImageBitmap(f);
 const canvas=document.createElement('canvas');
 const ratio=Math.min(1,1600/Math.max(img.width,img.height));
 canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 for(const quality of [.84,.7,.54,.36]){
 const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',quality));
 if(!blob||blob.size>450000)continue;
 const transfer=new DataTransfer();transfer.items.add(new File([blob],'vehiculo.jpg',{type:'image/jpeg'}));input.files=transfer.files;
 setPreview(canvas.toDataURL('image/jpeg',.4));onChange(true,false);return
 }
 throw Error()
 }catch{input.value='';setError(true);onChange(false,false)}finally{input.disabled=false}
 }}/></label>
 {error&&<p role="alert">No se pudo preparar la imagen. Prueba otra foto.</p>}
 {preview&&<img src={preview} alt={'Vista previa '+(index+1)} className="h-32 w-full rounded-xl object-contain bg-slate-100"/>}</div>
}
export default function DayForm({name}:{name:string}){
 const [status,action,pending]=useActionState(registerVehicleDay,'');
 const [states,set]=useState([0,0]);
 const [version,reset]=useState(0);
 return <form className="space-y-4" action={f=>{
 for(const k of ['image0','image1']){const file=f.get(k);if(file instanceof File&&file.size)f.append('photos',file);f.delete(k)}
 action(f);set([0,0]);reset(v=>v+1)
 }}>
 <div className="grid gap-3 sm:grid-cols-2"><div><input name="dayName" type="hidden" value={name}/><p className="text-sm text-slate-600">Conductor de la jornada</p><strong>{name}</strong></div>
 <label>Matrícula<input name="plate" required maxLength={16} placeholder="1234 ABC" className="block w-full rounded-lg border p-3 uppercase"/></label></div>
 <div key={version} className="grid gap-4 sm:grid-cols-2">{[0,1].map(i=><Photo key={i} index={i} onChange={(ok,busy)=>set(prev=>prev.map((s,j)=>j===i?busy?1:ok?2:0:s))}/>)}</div>
 {status&&<p role="alert" className="text-red-800">{status}</p>}
 <button disabled={pending||states[0]!==2||states.includes(1)} className="rounded-xl bg-blue-950 px-5 py-3 font-semibold text-white disabled:opacity-50">{pending?'Guardando…':states.includes(1)?'Preparando foto…':'Registrar vehículo'}</button>
 </form>
}
