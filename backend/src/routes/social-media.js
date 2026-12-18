import {Router,raw} from 'express';
import sharp from 'sharp';
import {createHash,timingSafeEqual} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
export const socialMediaRouter=Router();
const root=path.resolve(process.env.SOCIAL_MEDIA_DIR||'/app/data/social-media');
socialMediaRouter.post('/prepare',raw({type:'*/*',limit:'12mb'}),async(req,res)=>{
const expected=process.env.SOCIAL_MEDIA_LOOKUP_SECRET||'';
const got=req.get('x-social-media-secret')||'';
if(!expected||Buffer.byteLength(expected)!==Buffer.byteLength(got)||!timingSafeEqual(Buffer.from(expected),Buffer.from(got)))return res.status(401).json({error:'No autorizado'});
try{
if(!Buffer.isBuffer(req.body)||!req.body.length)return res.status(400).json({error:'Imagen vacía'});
const bytes=await sharp(req.body,{limitInputPixels:40000000,animated:false}).rotate().flatten({background:'#ffffff'}).resize(1080,1080,{fit:'contain',background:'#ffffff'}).jpeg({quality:88,mozjpeg:true}).toBuffer();
const hash=createHash('sha256').update(bytes).digest('hex');
await mkdir(root,{recursive:true});await writeFile(path.join(root,hash+'.jpg'),bytes,{flag:'w',mode:0o644});
res.json({imageUrl:'https://crm.iadavofrio.com/api/social-media/'+hash+'.jpg',contentType:'image/jpeg',width:1080,height:1080,bytes:bytes.length});
}catch{return res.status(422).json({error:'No se pudo convertir la imagen recibida'});}
});
socialMediaRouter.get('/:file',async(req,res)=>{
if(!/^[a-f0-9]{64}\.jpg$/.test(req.params.file))return res.sendStatus(404);
try{const b=await readFile(path.join(root,req.params.file));res.set({'Content-Type':'image/jpeg','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}).send(b);}catch{res.sendStatus(404);}
});
