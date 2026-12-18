import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { fields, leadKinds, requireCrm, statuses, crmTimestamp } from '@/lib/crm';
import { readPostgresLead } from '@/lib/postgres-store.mjs';
import { editLead, logout } from '../actions';

export default async function LeadDetails({params,searchParams}:{params:Promise<{id:string}>; searchParams:Promise<{saved?:string;error?:string}>}) {
  await requireCrm();
  const {id}=await params;
  if(!z.uuid().safeParse(id).success) notFound();
  const lead=await readPostgresLead(id).catch(()=>undefined);
  if(lead===undefined) return <p role="alert">Не удалось открыть заявку. Повторите позже. <Link href="/crm">Вернуться к заявкам</Link></p>;
  if(lead===null) notFound();
  const {saved,error}=await searchParams;
  const {payload}=lead;
  const received=crmTimestamp(payload.receivedAt);
  return <section>
    <Link href="/crm">← Все заявки</Link>
    <div className="crm-top"><h1>{leadKinds[payload.kind]}</h1><form action={logout}><button className="button outline" type="submit">Выйти</button></form></div>
    <p className="crm-meta"><span>{id}</span><time dateTime={payload.receivedAt}>{received.date} {received.time && `${received.time} МСК`}</time></p>
    <div className="crm-detail">
      <section className="crm-card"><h2>Данные заявки</h2><dl>{Object.entries(payload.values).map(([key,value])=><div key={key}><dt>{Object.hasOwn(fields,key)?fields[key]:key}</dt>
        <dd>{key==='email'?<a href={`mailto:${value}`}>{value}</a>:key==='phone'?<a href={`tel:${value.replace(/[^+\d]/g,'')}`}>{value}</a>:key==='date' && /^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('.'):value}</dd>
      </div>)}<div><dt>Страница отправки</dt><dd>{payload.source}</dd></div><div><dt>Версия согласия</dt><dd>{payload.consentVersion}</dd></div>
      {Object.entries(payload.attribution??{}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>
      <form className="crm-card" action={editLead}>
        <h2>Обработка заявки</h2>
        <input type="hidden" name="id" value={id}/><input type="hidden" name="revision" value={lead.revision}/>
        <label>Статус<select name="status" defaultValue={lead.status}>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label>Внутренняя заметка<textarea name="note" rows={6} maxLength={4000} defaultValue={lead.note}/></label>
        {saved==='1' && <p role="status">Изменения сохранены.</p>}
        {error==='conflict' && <p className="crm-error" role="alert">Заявка изменилась после открытия. Проверьте текущие данные перед сохранением.</p>}
        {error==='unavailable' && <p className="crm-error" role="alert">Не удалось сохранить изменения. Повторите позже.</p>}
        <button type="submit" className="button">Сохранить</button>
      </form>
    </div>
  </section>;
}
