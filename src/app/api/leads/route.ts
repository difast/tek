import { after } from 'next/server';
import { isIP } from 'node:net';
import { allowAttempt, notifyLead, saveLead } from '@/lib/lead-store.mjs';
import { validateLead } from '@/lib/lead-validation';

export const runtime='nodejs';
const maxBytes=16*1024;
function reply(status:number,message:string) {
  return Response.json({message},{status,headers:{'Cache-Control':'no-store',...(status===429?{'Retry-After':'900'}:{})}});
}
async function parseBody(req:Request):Promise<unknown> {
  const reader=req.body?.getReader();
  if(!reader) throw new SyntaxError();
  let size=0;
  const bytes:Uint8Array[]=[];
  for(;;) {
    const {value,done}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>maxBytes) {
      await reader.cancel();
      throw new RangeError();
    }
    bytes.push(value);
  }
  return JSON.parse(Buffer.concat(bytes).toString('utf8'));
}
export async function POST(req:Request) {
  if(process.env.LEADS_ENABLED!=='true' || !process.env.LEADS_RATE_SECRET || process.env.LEADS_RATE_SECRET.length<32)
    return reply(503,'Приём заявок временно недоступен.');
  const origin=req.headers.get('origin');
  const trusted=(process.env.LEADS_ALLOWED_ORIGINS || process.env.SITE_URL || '').split(',').map(value=>value.trim()).filter(Boolean);
  if(!origin || !trusted.includes(origin) || req.headers.get('sec-fetch-site')==='cross-site') return reply(403,'Отправьте запрос с сайта «Фортрейс».');
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json') return reply(415,'Неверный формат запроса.');
  if(Number(req.headers.get('content-length'))>maxBytes) return reply(413,'Запрос слишком большой.');
  const address=process.env.LEADS_CLIENT_IP_HEADER ? req.headers.get(process.env.LEADS_CLIENT_IP_HEADER)?.trim() : undefined;
  const client=address && isIP(address) ? address : 'shared';
  let raw:unknown;
  try {
    if(!await allowAttempt(client)) return reply(429,'Слишком много запросов. Повторите попытку через 15 минут.');
    raw=await parseBody(req);
  } catch(error) {
    if(error instanceof RangeError) return reply(413,'Запрос слишком большой.');
    if(error instanceof SyntaxError) return reply(400,'Не удалось прочитать запрос.');
    return reply(503,'Приём заявок временно недоступен.');
  }
  const validated=validateLead(raw);
  if(!validated.data) return reply(422,validated.message);
  try {
    const result=await saveLead(validated.data);
    if(result==='conflict') return reply(409,'Обновите страницу и отправьте заявку повторно.');
    after(async ()=> {
      try { await notifyLead(validated.data.submissionId); }
      catch { console.error('Fortrace notification queue unavailable'); }
    });
  } catch {
    return reply(503,'Заявку не удалось сохранить. Повторите отправку позже.');
  }
  return Response.json({accepted:true},{status:201,headers:{'Cache-Control':'no-store'}});
}
