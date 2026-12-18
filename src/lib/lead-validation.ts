import { z } from 'zod';
import { getFields, transportOptions } from './fields';

const envelope=z.object({
  kind:z.enum(['quote','commercial','carrier']),
  format:z.enum(['compact','full']),
  submissionId:z.uuid(),
  source:z.string().regex(/^[a-z0-9/-]{1,120}$/),
  consent:z.literal('yes'),
  website:z.literal('').optional(),
  attribution:z.partialRecord(z.enum(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid']),z.string().max(160)).optional(),
}).passthrough();

function validInn(value:string) {
  if(!/^\d{10}$|^\d{12}$/.test(value)) return false;
  const checksum=(weights:number[])=>weights.reduce((sum,weight,index)=>sum+weight*Number(value[index]),0)%11%10;
  return value.length===10
    ? checksum([2,4,10,3,5,9,4,6,8])===Number(value[9])
    : checksum([7,2,4,10,3,5,9,4,6,8])===Number(value[10]) && checksum([3,7,2,4,10,3,5,9,4,6,8])===Number(value[11]);
}
export function validateLead(raw:unknown) {
  const parsed=envelope.safeParse(raw);
  if(!parsed.success) return {message:'Проверьте согласие на обработку данных и заполнение формы.'} as const;
  const {kind,format,submissionId,source,attribution}=parsed.data;
  if(format==='compact' && kind!=='quote') return {message:'Для этой заявки требуется полная форма.'} as const;
  const values:Record<string,string>={};
  for(const field of getFields(kind,format)) {
    const input=parsed.data[field.name] ?? '';
    if(typeof input!=='string') return {message:`Проверьте поле «${field.title}».`} as const;
    const value=input.trim();
    if(!value && !field.required) continue;
    const number=Number(value);
    const valid=value.length>0 && value.length<=(field.type==='textarea'?1000:180)
      && (field.type!=='email' || z.email().safeParse(value).success)
      && (field.type!=='tel' || (/^[+\d() .-]+$/.test(value) && /^\d{10,15}$/.test(value.replace(/\D/g,''))))
      && (field.type!=='number' || (/^\d+(\.\d+)?$/.test(value) && number>0 && number<=1_000_000))
      && (field.type!=='date' || z.iso.date().safeParse(value).success)
      && (field.type!=='select' || transportOptions.includes(value))
      && (field.name!=='fleet' || Number.isSafeInteger(number))
      && (field.name!=='inn' || validInn(value));
    if(!valid) return {message:`Проверьте поле «${field.title}».`} as const;
    values[field.name]=value;
  }
  return {data:{kind,format,submissionId,source,attribution,values,consentVersion:process.env.CONSENT_VERSION || 'draft',receivedAt:new Date().toISOString()}} as const;
}
