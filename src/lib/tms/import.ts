import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { postgresTransaction } from '@/lib/postgres-store.mjs';
import { can, onlyOwn, mayWrite, type Principal } from './access';
import { parseRecord } from './validation';

const keys=['name','role','inn','kpp','ogrn','phone','email','legal_address','actual_address','contacts'] as const;

// The input format is a UTF-8 CSV with semicolon delimiters and conventional quoting.
function readCsv(text:string) {
  const records:string[][]=[];
  let record:string[]=[],cell='',inQuotes=false;
  for(let index=0;index<text.length;index++){
    const char=text[index];
    if(char==='"'){
      if(inQuotes && text[index+1]==='"'){cell+='"';index++;}
      else if(inQuotes||!cell) inQuotes=!inQuotes;
      else throw new Error('csv');
    } else if(inQuotes) cell+=char;
    else if(char===';'){record.push(cell);cell='';}
    else if(char==='\n'||char==='\r'){
      if(char==='\r'&&text[index+1]==='\n') index++;
      record.push(cell);if(record.some(Boolean)) records.push(record);
      record=[];cell='';
    } else cell+=char;
  }
  if(inQuotes) throw new Error('csv');
  record.push(cell);
  if(record.some(Boolean)) records.push(record);
  return records;
}
export function parseParties(text:string) {
  const [header,...rows]=readCsv(text.replace(/^\uFEFF/,''));
  const normalized=header?.map(value=>value.trim().toLowerCase());
  if(!normalized || new Set(normalized).size!==normalized.length||!normalized.includes('name')||!normalized.includes('role')||
    !normalized.includes('inn')||normalized.some(value=>!(keys as readonly string[]).includes(value))||rows.length===0||rows.length>500)
    throw new Error('csv');
  return rows.map((row,index)=>{
    if(row.length!==normalized.length) throw new Error('line '+(index+2));
    const data=new FormData();
    normalized.forEach((key,i)=>data.set(key==='name'?'title':key,row[i]));
    data.set('status','active');
    try{
      const record=parseRecord('parties',data);
      if(!record.data.inn) throw new Error('inn');
      return record;
    }catch{throw new Error('line '+(index+2));}
  });
}
export async function importParties(person:Principal,rows:ReturnType<typeof parseParties>) {
  if(!can(person,'sales')||!mayWrite(person,'parties')) throw new Error('forbidden');
  return postgresTransaction(async connection=>{
    let inserted=0;
    for(const row of rows){
      const id=randomUUID();
      const result=await connection.query(`
        INSERT INTO fortrace_tms_records(id,kind,title,status,data,responsible_id) VALUES ($1,'parties',$2,'active',$3,$4) ON CONFLICT DO NOTHING
      `,[id,row.title,JSON.stringify(row.data),onlyOwn(person,'sales')?person.id:null]);
      if(!result.rowCount) continue;
      inserted++;
      await connection.query(`INSERT INTO fortrace_tms_audit(actor,kind,entity_id,event,current) VALUES ($1,'parties',$2,'csv-import',$3)`,
        [person.email,id,JSON.stringify({title:row.title,data:row.data})]);
    }
    return {inserted,skipped:rows.length-inserted};
  });
}
export const countString=z.string().regex(/^\d{1,3}$/);
