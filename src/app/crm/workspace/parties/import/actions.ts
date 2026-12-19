'use server';

import { redirect } from 'next/navigation';
import { requireCrm } from '@/lib/crm';
import { importParties, parseParties } from '@/lib/tms/import';

export async function runImport(form:FormData) {
  const actor=await requireCrm('sales');
  const file=form.get('file');
  const path='/crm/workspace/parties/import';
  if(!(file instanceof File)||file.size===0||file.size>128_000) redirect(path+'?error=file');
  let rows:ReturnType<typeof parseParties>;
  try { rows=parseParties(await file.text()); }
  catch(error) {
    const info=error instanceof Error && /^line \d+$/.test(error.message)?error.message.replace('line ',''):'';
    redirect(path+'?'+new URLSearchParams({error:'csv',line:info}));
  }
  if(form.get('mode')!=='insert') redirect(path+'?checked='+rows.length);
  const result=await importParties(actor,rows).catch(()=>null);
  if(!result) redirect(path+'?error=database');
  redirect(path+'?'+new URLSearchParams({inserted:String(result.inserted),skipped:String(result.skipped)}));
}
