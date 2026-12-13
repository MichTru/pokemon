// Run offline with an administrator's DATABASE_URL. No public write endpoint.
import pg from 'pg';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {catalog} from './engine.mjs';
import {initializeCatalog} from './catalog.mjs';
const folder=process.argv[2];
if(!folder || !process.env.DATABASE_URL) throw Error('Specificare cartella e DATABASE_URL');
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9♀♂]/g,'');
const names=new Map(catalog.map(p=>[clean(p.name),p.id]));
const files=new Map();
for(const name of await readdir(folder)){
 if(!/\.webp$/i.test(name))continue;
 const base=name.slice(0,-5);
 const id=Number(base.replace(/^#/,''))||names.get(clean(base));
 if(!Number.isInteger(id)||!catalog[id-1]||files.has(id))throw Error('Nome sconosciuto o duplicato: '+name);
 files.set(id,name);
}
if(!files.size)throw Error('Nessuna immagine WebP');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 await initializeCatalog(pool);
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  for(const [id,file] of files){
   const image=await readFile(join(folder,file));
   if(image.length>524288||image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP')throw Error('Immagine non valida: '+file);
   await c.query('UPDATE porcemons.species SET photo=$1, revision=revision+1 WHERE id=$2',[image,id]);
  }
  await c.query('COMMIT');
  console.log(files.size,'immagini salvate');
 }catch(err){await c.query('ROLLBACK');throw err}finally{c.release()}
}finally{await pool.end()}
