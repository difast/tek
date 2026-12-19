import { z } from 'zod';
import { carrierChecks, customerChecks, documentTypes, modules, orderModels, salesStages } from './catalog';

export const uuid=z.uuid();
export const date=z.iso.date();
const text=(limit:number)=>z.string().trim().max(limit);
const money=/^\d{1,11}(?:[.,]\d{1,2})?$/;
export function kopeks(raw:string|undefined) {
  if(!raw || !/^\d{1,30}(?:[.,]\d{1,2})?$/.test(raw)) return 0n;
  const [whole,fraction='']=raw.replace(',','.').split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
export function moneyLabel(value:bigint) {
  const negative=value<0n;
  const absolute=negative?-value:value;
  return (negative?'−':'')+(absolute/100n).toLocaleString('ru-RU')+','+(absolute%100n).toString().padStart(2,'0')+' ₽';
}
function problem(label:string):never { throw new Error('field:'+label); }
export type RecordInput={title:string;status:string;day:string|null;deadline:string|null;orderId:string|null;partyId:string|null;leadId:string|null;responsibleId:string|null;data:Record<string,string>};

export function parseRecord(kind:string,form:FormData):RecordInput {
  const spec=modules[kind];
  if(!spec) throw new Error('missing');
  const str=(name:string,max=300)=>{
    const value=text(max).safeParse(form.get(name)??'');
    if(!value.success) problem(name);
    return value.data;
  };
  const title=str('title',180),status=str('status',30);
  if(!title) problem('Название');
  if(!Object.hasOwn(spec.statuses,status)) problem('Статус');
  const day=spec.date?str('day',10):'',deadline=spec.deadline?str('deadline',10):'';
  if(day&&!date.safeParse(day).success) problem(spec.date!);
  if(deadline&&!date.safeParse(deadline).success) problem(spec.deadline!);
  if(day&&deadline&&day>deadline&&['orders','policies','campaigns','settings'].includes(kind)) problem(spec.deadline!);
  const link=(name:string,label:string)=>{
    const value=str(name,36);
    if(value && !uuid.safeParse(value).success) problem(label);
    return value||null;
  };
  const data:Record<string,string>={};
  for(const field of spec.fields) {
    if(field.type==='checklist') {
      const checks=str('subject')==='carrier'?carrierChecks:customerChecks;
      const allowed=new Set<string>(checks.map(([key])=>key));
      data[field.key]=[...new Set(form.getAll(str('subject')+'_checks').filter((item):item is string=>typeof item==='string'&&allowed.has(item)))].sort().join(',');
      continue;
    }
    const value=str(field.key,field.type==='textarea'?8000:field.type==='url'?1600:300);
    if(!value && field.required) problem(field.label);
    if(!value) continue;
    const valid=field.type==='money'?money.test(value):
      field.type==='decimal'?/^\d{1,9}([.,]\d{1,4})?$/.test(value):
      field.type==='count'?/^\d{1,9}$/.test(value):
      field.type==='date'?date.safeParse(value).success:
      field.type==='time'?/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value):
      field.type==='email'?z.email().safeParse(value).success:
      field.type==='url'?z.url({protocol:/^https$/}).safeParse(value).success:
      field.type==='reference'||field.type==='contact'?uuid.safeParse(value).success:
      field.type==='select'?Object.hasOwn(field.options??{},value):true;
    if(!valid) problem(field.label);
    data[field.key]=['money','decimal'].includes(field.type)?value.replace(',','.'):value;
  }
  if(kind==='orders' && !Object.hasOwn(orderModels,data.model)) problem('Договорная модель');
  if(kind==='parties' && data.inn && !/^(\d{10}|\d{12})$/.test(data.inn)) problem('ИНН');
  if(kind==='documents' && data.type && !((documentTypes as Record<string,string[]>)[data.category]??[]).includes(data.type)) problem('Вид документа');
  return {title,status,day:day||null,deadline:deadline||null,data,
    partyId:spec.party?link('party_id',spec.partyCaption||'Контрагент'):null,
    orderId:spec.order?link('order_id','Заказ'):null,
    leadId:kind==='orders'?link('lead_id','Заявка'):null,
    responsibleId:link('responsible_id','Ответственный'),
  };
}
export function parseStage(form:FormData) {
  const data=z.object({
    lead_id:uuid,stage:z.string().refine(value=>Object.hasOwn(salesStages,value)),
    party_id:z.union([uuid,z.literal('')]),responsible_id:z.union([uuid,z.literal('')]),
    next_contact:z.union([date,z.literal('')]),reason:text(600),
    revision:z.coerce.number().int().min(0).max(2_147_483_646),
  }).parse(Object.fromEntries(form));
  if(data.stage==='lost'&&!data.reason) problem('Причина отказа');
  return data;
}
