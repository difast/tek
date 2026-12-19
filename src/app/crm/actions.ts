'use server';

import { redirect } from 'next/navigation';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { forgetCrmSession, isCrmStatus, requireCrm, tryCrmLogin } from '@/lib/crm';
import { mayWrite, onlyOwn } from '@/lib/tms/access';
import { updateCrmLead } from '@/lib/postgres-store.mjs';
import { postgresFailure } from '@/lib/postgres-options.mjs';

export async function login(form:FormData) {
  const fields=z.object({login:z.string().max(254),password:z.string().max(512)}).safeParse(Object.fromEntries(form));
  if(!fields.success) redirect('/crm/login?error=invalid');
  const status=await tryCrmLogin(fields.data.login,fields.data.password).catch(error=>{
    const reference=randomBytes(5).toString('hex');
    console.error(`[fortrace-crm] login ${reference} ${postgresFailure(error)}`);
    redirect(`/crm/login?error=unavailable&ref=${reference}`);
  });
  if(status==='ok') redirect('/crm');
  if(status==='staff') redirect('/crm/dashboard');
  redirect(`/crm/login?error=${status}`);
}
export async function logout() {
  await forgetCrmSession();
  redirect('/crm/login');
}
export async function editLead(form:FormData) {
  const actor=await requireCrm('sales');
  if(!mayWrite(actor,'sales')) redirect('/crm/dashboard?denied=1');
  const data=z.object({
    id:z.uuid(),status:z.string().refine(isCrmStatus),note:z.string().trim().max(4000),
    revision:z.string().regex(/^\d{1,10}$/).transform(Number).refine(value=>value<=2_147_483_646),
  }).safeParse(Object.fromEntries(form));
  if(!data.success) redirect('/crm?error=invalid');
  const saved=await updateCrmLead({...data.data,actor:actor.email,responsible:onlyOwn(actor,'sales')?actor.id:null}).catch(()=>null);
  redirect(`/crm/${data.data.id}?${saved?'saved=1':saved===null?'error=unavailable':'error=conflict'}`);
}
