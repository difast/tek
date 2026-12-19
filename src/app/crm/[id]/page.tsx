import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { fields, leadKinds, requireCrm, statuses, crmTimestamp } from '@/lib/crm';
import { readPostgresLead } from '@/lib/postgres-store.mjs';
import { editLead } from '../actions';
import { mayWrite } from '@/lib/tms/access';
import { persistSale } from '../workspace/actions';
import { Feedback, OptionList } from '../workspace/ui';
import { saleById, options, history } from '@/lib/tms/store';
import { salesStages } from '@/lib/tms/catalog';

export default async function LeadDetails({params,searchParams}:{params:Promise<{id:string}>; searchParams:Promise<{saved?:string;error?:string;pipeline?:string}>}) {
  const actor=await requireCrm('sales');
  const {id}=await params;
  if(!z.uuid().safeParse(id).success) notFound();
  const sale=await saleById(actor,id).catch(()=>undefined);
  const lead=sale===undefined?undefined:sale===null?null:await readPostgresLead(id).catch(()=>undefined);
  if(lead===undefined) return <p role="alert">Не удалось открыть заявку. Повторите позже. <Link href="/crm">Вернуться к заявкам</Link></p>;
  if(lead===null) notFound();
  const {saved,error,pipeline}=await searchParams;
  const {payload}=lead;
  const received=crmTimestamp(payload.receivedAt);
  return <section>
    <Link href="/crm">← Все заявки</Link>
    <div className="crm-top"><h1>{leadKinds[payload.kind]}</h1>{payload.kind!=='carrier'&&mayWrite(actor,'orders')&&<Link className="button" href={'/crm/workspace/orders/new?lead='+id}>Создать заказ</Link>}</div>
    <Feedback saved={pipeline} error={error?.startsWith('field:')||error==='link'||error==='duplicate'?error:undefined}/>
    <p className="crm-meta"><span>{id}</span><time dateTime={payload.receivedAt}>{received.date} {received.time && `${received.time} МСК`}</time></p>
    <div className="crm-detail">
      <section className="crm-card"><h2>Данные заявки</h2><dl>{Object.entries(payload.values).map(([key,value])=><div key={key}><dt>{Object.hasOwn(fields,key)?fields[key]:key}</dt>
        <dd>{key==='email'?<a href={`mailto:${value}`}>{value}</a>:key==='phone'?<a href={`tel:${value.replace(/[^+\d]/g,'')}`}>{value}</a>:key==='date' && /^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('.'):value}</dd>
      </div>)}<div><dt>Страница отправки</dt><dd>{payload.source}</dd></div><div><dt>Версия согласия</dt><dd>{payload.consentVersion}</dd></div>
      {Object.entries(payload.attribution??{}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>
      {mayWrite(actor,'sales')&&<form className="crm-card" action={editLead}>
        <h2>Обработка заявки</h2>
        <input type="hidden" name="id" value={id}/><input type="hidden" name="revision" value={lead.revision}/>
        <label>Статус<select name="status" defaultValue={lead.status}>{Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label>Внутренняя заметка<textarea name="note" rows={6} maxLength={4000} defaultValue={lead.note}/></label>
        {saved==='1' && <p role="status">Изменения сохранены.</p>}
        {error==='conflict' && <p className="crm-error" role="alert">Заявка изменилась после открытия. Проверьте текущие данные перед сохранением.</p>}
        {error==='unavailable' && <p className="crm-error" role="alert">Не удалось сохранить изменения. Повторите позже.</p>}
        <button type="submit" className="button">Сохранить</button>
      </form>}
    </div>
    {sale&&payload.kind!=='carrier'&&mayWrite(actor,'sales')&&<SalePanel sale={sale} actor={actor}/>}
  </section>;
}

async function SalePanel({sale,actor}:{sale:NonNullable<Awaited<ReturnType<typeof saleById>>>;actor:Awaited<ReturnType<typeof requireCrm>>}) {
  const [clients,staff,events]=await Promise.all([options(actor,'parties',['customer','both'],sale.party_id||undefined),options(actor,'staff',undefined,sale.responsible_id||undefined),history(actor,'sales',sale.id)]);
  return <section className="tms-detail-subsection">
    <form className="tms-form" action={persistSale}><h2>Воронка продаж</h2>
      <input type="hidden" name="lead_id" value={sale.id}/><input type="hidden" name="revision" value={sale.revision}/>
      <div className="tms-grid"><label>Этап<select name="stage" defaultValue={sale.stage}><OptionList values={salesStages}/></select></label>
      <label>Клиент<select name="party_id" defaultValue={sale.party_id||''}><option value="">Выберите клиента</option>{clients.map(client=><option key={client.id} value={client.id}>{client.label}</option>)}</select></label>
      <label>Ответственный<select name="responsible_id" defaultValue={sale.responsible_id||''}><option value="">Не назначен</option>{staff.map(person=><option key={person.id} value={person.id}>{person.label}</option>)}</select></label>
      <label>Следующий контакт<input name="next_contact" type="date" defaultValue={sale.next_contact||''}/></label>
      <label className="tms-span">Причина отказа<textarea name="reason" maxLength={600} rows={2} defaultValue={sale.reason||''}/></label></div>
      <button className="button" type="submit">Сохранить этап</button>
    </form>
    {events.length>0&&<section className="tms-panel"><h2>История заявки</h2><ul className="tms-list">{events.map(event=><li key={event.id}><span>{event.actor}</span>
      <span>{event.event==='stage'?'Изменён этап':event.event==='order-created'?'Создан заказ':'Изменена заявка'}</span>
      <time dateTime={event.occurred_at.toISOString()}>{event.occurred_at.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})}</time>
    </li>)}</ul></section>}
  </section>;
}
