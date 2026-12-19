'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireCrm } from '@/lib/crm';
import { can } from '@/lib/tms/access';
import { roles, type Role } from '@/lib/tms/access';
import { archiveEntry, moduleAccess, personKey, saveEntry, saveStage, saveView } from '@/lib/tms/store';
import { parseRecord, parseStage, uuid } from '@/lib/tms/validation';
import { saveEmployee } from '@/lib/tms/staff';
import { queryPostgres } from '@/lib/postgres-store.mjs';

const fields=(form:FormData)=>Object.fromEntries(form);
const recordId=z.union([uuid,z.literal('')]);
const version=z.coerce.number().int().min(0).max(2_147_483_646);
const staffRole=z.string().refine((item):item is Role=>Object.hasOwn(roles,item));
function failure(error:unknown) {
  if(error instanceof z.ZodError) return 'validation';
  const err=error as {code?:string;message?:string};
  if(err.code==='23505') return 'duplicate';
  if(err.message?.startsWith('field:')) return err.message;
  return ['file','file-limit','validation','forbidden','missing','conflict','link','party','order','dates','participants','review','incident','coverage','checklist','documents','signedFile','policy','amount','version','paidDate','password','reserved-email'].includes(err.message||'')
    ?err.message!:'unavailable';
}
function back(path:string,error:unknown):never {redirect(path+'?'+new URLSearchParams({error:failure(error)}));}

export async function persistEntry(kind:string,form:FormData) {
  const actor=await requireCrm();
  if(!moduleAccess(actor,kind)) redirect('/crm/dashboard?denied=1');
  const parsed=z.object({id:recordId,revision:version}).safeParse(fields(form));
  if(!parsed.success) back('/crm/workspace/'+kind,new Error('validation'));
  const {id,revision}=parsed.data;
  const path='/crm/workspace/'+kind+'/'+(id||'new');
  let saved:string;
  try { saved=await saveEntry(actor,kind,id||null,revision,parseRecord(kind,form)); }
  catch(error) { back(path,error); }
  redirect('/crm/workspace/'+kind+'/'+saved+'?saved=1');
}
export async function changeArchive(kind:string,form:FormData) {
  const actor=await requireCrm();
  if(!moduleAccess(actor,kind)) redirect('/crm/dashboard?denied=1');
  const parsed=z.object({id:uuid,revision:version,restore:z.enum(['true','false'])}).safeParse(fields(form));
  if(!parsed.success) back('/crm/workspace/'+kind,new Error('validation'));
  const {id,revision,restore}=parsed.data;
  try { await archiveEntry(actor,kind,id,revision,restore==='true'); }
  catch(error) { back('/crm/workspace/'+kind+'/'+id,error); }
  redirect('/crm/workspace/'+kind+(restore==='true'?'':'?archive=1'));
}
export async function persistSale(form:FormData) {
  const actor=await requireCrm('sales');
  const id=uuid.safeParse(form.get('lead_id'));
  if(!id.success) back('/crm/workspace/sales',new Error('validation'));
  const path='/crm/'+id.data;
  try { await saveStage(actor,parseStage(form)); }
  catch(error) { back(path,error); }
  redirect(path+'?pipeline=1');
}
export async function persistEmployee(form:FormData) {
  const actor=await requireCrm('staff');
  const value=z.object({
    id:recordId,name:z.string().trim().min(1).max(120),email:z.email().transform(value=>value.toLowerCase()),
    password:z.union([z.string().min(16).max(128),z.literal('')]),disabled:z.enum(['true','false']),
  }).safeParse(fields(form));
  const selected=z.array(staffRole).min(1).max(12).safeParse(form.getAll('roles'));
  const path='/crm/workspace/staff';
  if(!value.success||!selected.success) back(path,new Error('validation'));
  const {id,...rest}=value.data;
  try { await saveEmployee(actor,{...rest,id:id||undefined,disabled:rest.disabled==='true',roles:[...new Set(selected.data)]}); }
  catch(error) { back(path,error); }
  redirect(path+'?saved=1');
}
export async function markNotice(form:FormData) {
  const actor=await requireCrm();
  const notice=z.string().regex(/^[a-z0-9:_-]{1,100}$/).safeParse(form.get('notice'));
  if(notice.success) await queryPostgres('INSERT INTO fortrace_tms_read_notice(principal,notice) VALUES($1,$2) ON CONFLICT DO NOTHING',[personKey(actor),notice.data]);
  redirect('/crm/workspace/notifications');
}
export async function chooseView(kind:string,form:FormData) {
  const actor=await requireCrm();
  if(!moduleAccess(actor,kind)) redirect('/crm/dashboard?denied=1');
  const parsed=z.object({name:z.string().trim().min(1).max(60),filters:z.string().max(900),remove:z.enum(['yes','no'])}).safeParse(fields(form));
  if(!parsed.success) back('/crm/workspace/'+kind,new Error('validation'));
  const next=new URLSearchParams(parsed.data.filters);
  const criteria=Object.fromEntries([...next].filter(([key])=>['q','status','category','sort','mode','from','to'].includes(key)));
  await saveView(actor,kind,parsed.data.name,criteria,parsed.data.remove==='yes');
  redirect('/crm/workspace/'+kind+'?'+new URLSearchParams(criteria));
}

export async function uploadAttachment(kind:string,id:string,form:FormData) {
  const actor=await requireCrm();
  if(!moduleAccess(actor,kind)||!uuid.safeParse(id).success) redirect('/crm/dashboard?denied=1');
  const file=form.get('attachment');
  const path=`/crm/workspace/${kind}/${id}`;
  if(!(file instanceof File)) back(path,new Error('file'));
  try {
    const {addFile}=await import('@/lib/tms/files');
    await addFile(actor,kind,id,file,String(form.get('visibility')||'module'));
  } catch(error) {back(path,error);}
  redirect(path+'?saved=1#attachments');
}


export async function saveNotices(form:FormData) {
  const actor=await requireCrm();
  const allowed=new Set(['sales','events','orders','reviews','incidents','drivers','vehicles','policies','claims','ledger','documents','legal','campaigns','tasks']);
  const muted=[...new Set(form.getAll('muted').filter((value): value is string=>typeof value==='string'&&allowed.has(value)))];
  await queryPostgres(`INSERT INTO fortrace_tms_notice_preferences VALUES($1,$2)
    ON CONFLICT(principal) DO UPDATE SET muted=EXCLUDED.muted`,[personKey(actor),muted]);
  redirect('/crm/workspace/notifications');
}
