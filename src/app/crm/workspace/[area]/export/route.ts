import { crmPrincipal } from '@/lib/crm';
import { moduleAccess,listEntries } from '@/lib/tms/store';
import { modules } from '@/lib/tms/catalog';
import { date } from '@/lib/tms/validation';

const cell=(value:unknown)=>{
  const text=String(value??'');
  const safe=/^[\s\u0000-\u001f]*[=+\-@]|^[\t\r\n]/.test(text)?"'"+text:text;
  return '"'+safe.replaceAll('"','""')+'"';
};

export async function GET(request:Request,{params}:{params:Promise<{area:string}>}) {
  const actor=await crmPrincipal();
  if(!actor) return new Response('Unauthorized',{status:401});
  const {area}=await params;
  if(!moduleAccess(actor,area)) return new Response('Forbidden',{status:403});
  const search=new URL(request.url).searchParams;
  const filterDate=(name:string)=>{
    const value=date.safeParse(search.get(name));
    return value.success?value.data:undefined;
  };
  const byDeadline=area==='ledger'&&search.get('mode')==='calendar';
  const rows=await listEntries(actor,area,{q:search.get('q')?.slice(0,150),status:search.get('status')??undefined,
    category:search.get('category')??undefined,archived:search.get('archive')==='1',
    from:filterDate('from'),to:filterDate('to'),byDeadline,sort:byDeadline?'due':search.get('sort')??undefined,limit:10000});
  const labels=modules[area].fields;
  const head=['ID','Номер','Название','Статус','Дата','Срок','Контрагент','Заказ','Ответственный',...labels.map(field=>field.label)].map(cell).join(';');
  const csv=rows.map(entry=>[entry.id,entry.number,entry.title,entry.status,entry.day,entry.deadline,entry.party_id,entry.order_id,entry.responsible_id,
    ...labels.map(field=>entry.data[field.key])].map(cell).join(';'));
  return new Response('\uFEFF'+[head,...csv].join('\r\n'),{headers:{
    'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="fortreis-${area}.csv"`,'Cache-Control':'private, no-store',
  }});
}
