import { randomUUID } from 'node:crypto';
import { postgresTransaction, queryPostgres } from '@/lib/postgres-store.mjs';
import { can, mayWrite, type Principal } from './access';
import { entryById, moduleAccess } from './store';

const supported={
  'application/pdf':{ext:'pdf',magic:Buffer.from('%PDF-')},
  'image/png':{ext:'png',magic:Buffer.from([137,80,78,71,13,10,26,10])},
  'image/jpeg':{ext:'jpg',magic:Buffer.from([255,216,255])},
  'image/webp':{ext:'webp',magic:Buffer.from('RIFF')},
};
export const fileClassifications={module:'Участникам раздела',drivers:'Документы водителей',finance:'Финансовые документы',legal:'Юридические документы',security:'Служба безопасности'};
export const fileModules=new Set(['parties','drivers','vehicles','orders','events','reviews','incidents','exceptions','policies','claims','documents','legal','tasks']);
type FileMeta={id:string;name:string;media_type:string;created_at:Date;bytes:number;visibility:string};
export async function filesFor(person:Principal,kind:string,id:string) {
  if(!fileModules.has(kind)||!await entryById(person,kind,id)) return [];
  return (await queryPostgres<FileMeta>('SELECT id,name,media_type,created_at,octet_length(content) AS bytes,visibility FROM fortrace_tms_files WHERE record_id=$1 ORDER BY created_at DESC LIMIT 100',[id])).rows.filter(file=>file.visibility==='module'||can(person,file.visibility));
}
export async function addFile(person:Principal,kind:string,id:string,file:File,visibility:string) {
  if(!fileModules.has(kind)) throw new Error('file');
  if(!mayWrite(person,kind)) throw new Error('forbidden');
  if(!Object.hasOwn(fileClassifications,visibility)||visibility!=='module'&&!can(person,visibility)) throw new Error('forbidden');
  const row=await entryById(person,kind,id);
  if(!row||row.archived_at) throw new Error('file');
  if(!Object.hasOwn(supported,file.type)||file.size===0||file.size>2*1024*1024) throw new Error('file');
  const type=file.type as keyof typeof supported;
  const content=Buffer.from(await file.arrayBuffer());
  if(!content.subarray(0,supported[type].magic.length).equals(supported[type].magic) || type==='image/webp'&&content.subarray(8,12).toString()!=='WEBP')
    throw new Error('file');
  const basename=file.name.replace(/[\x00-\x1f\x7f/\\]/g,'').replace(/\.[a-z0-9]+$/i,'').trim().slice(0,130)||'Документ';
  const name=basename+'.'+supported[type].ext;
  await postgresTransaction(async conn=>{
    await conn.query('SELECT id FROM fortrace_tms_records WHERE id=$1 AND archived_at IS NULL FOR UPDATE',[id]).then(r=>{if(!r.rowCount)throw new Error('file');});
    const count=(await conn.query<{value:number}>('SELECT count(*)::integer AS value FROM fortrace_tms_files WHERE record_id=$1',[id])).rows[0].value;
    if(count>=100) throw new Error('file-limit');
    const fileId=randomUUID();
    await conn.query('INSERT INTO fortrace_tms_files (id,record_id,name,media_type,content,visibility) VALUES ($1,$2,$3,$4,$5,$6)',[fileId,id,name,type,content,visibility]);
    await conn.query('INSERT INTO fortrace_tms_audit (actor,kind,entity_id,event,current) VALUES ($1,$2,$3,$4,$5)',
      [person.email,kind,id,'file-added',JSON.stringify({id:fileId,name})]);
  });
}
export async function readFile(person:Principal,kind:string,id:string,fileId:string) {
  if(!fileModules.has(kind)||!moduleAccess(person,kind)||!await entryById(person,kind,id)) return null;
  return postgresTransaction(async conn=>{
    const file=(await conn.query<{name:string;media_type:string;content:Buffer;visibility:string}>(
      'SELECT name,media_type,content,visibility FROM fortrace_tms_files WHERE id=$1 AND record_id=$2',[fileId,id])).rows[0];
    if(file && file.visibility!=='module' && !can(person,file.visibility)) return null;
    if(file) await conn.query('INSERT INTO fortrace_tms_audit (actor,kind,entity_id,event,current) VALUES ($1,$2,$3,$4,$5)',
      [person.email,kind,id,'file-read',JSON.stringify({id:fileId,name:file.name})]);
    return file??null;
  });
}
