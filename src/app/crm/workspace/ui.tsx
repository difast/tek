import Link from 'next/link';
import { options, type Entry } from '@/lib/tms/store';
import { carrierChecks, customerChecks, documentTypes, modules, type Field } from '@/lib/tms/catalog';
import type { Principal } from '@/lib/tms/access';
import { can, sensitiveFinance, sensitivePartyFinance } from '@/lib/tms/access';
import { kopeks, moneyLabel } from '@/lib/tms/validation';
import { changeArchive, persistEntry } from './actions';

export const messages:Record<string,string>={
  validation:'Проверьте заполнение формы.',forbidden:'У вашей роли нет доступа к этой операции.',
  missing:'Запись недоступна или перемещена в архив.',conflict:'Запись изменили после открытия. Обновите карточку и проверьте изменения.',
  duplicate:'Запись с таким ИНН, адресом сотрудника или исходной заявкой уже существует.',
  link:'Одна из связанных записей недоступна, архивирована или относится к другой категории.',
  party:'Выберите контрагента нужного типа.',order:'Укажите связанный заказ.',
  dates:'Заполните даты загрузки, доставки или действия документа.',participants:'Назначьте допущенных перевозчика, водителя и транспорт. Водитель и транспорт должны относиться к выбранному перевозчику.',
  review:'Подтверждение требует действующих допусков заказчика и перевозчика на срок рейса.',
  incident:'По заказу или контрагенту открыт критический инцидент.',
  coverage:'Проверьте полис, период, категорию груза, стоимость и страховые лимиты до подтверждения.',
  file:'Выберите корректный PDF, PNG, JPEG или WebP до 2 МБ.',
  'file-limit':'В карточке уже 100 файлов.',
  coordinates:'Укажите корректную пару широты и долготы.',
  participantExpiry:'Срок документа водителя или транспорта истекает до доставки.',
  prohibitedCargo:'Категория груза запрещена активной настройкой.',
  margin:'Для подтверждения требуется расчёт с маржинальностью не ниже настроенного порога.',
  credit:'Сумма заказа и открытой задолженности превышает кредитный лимит либо стоимость не указана.',
  checklist:'Заполните обязательный чек-лист и источник проверки перед выдачей допуска.',
  signedFile:'Для статуса «Подписан» приложите документ или укажите доступную ссылку.',
  documents:'Для закрытия нужны подписанные документы по договорной модели.',
  policy:'Для проверки полиса укажите даты, территорию, категории, лимит на случай и ссылку на полис.',
  amount:'Суммы выплаты, согласования и требования должны идти по возрастанию.',
  version:'Укажите версию шаблона.',paidDate:'Укажите дату фактической оплаты.',
  password:'Задайте сотруднику пароль от 16 символов.', 'reserved-email':'Этот адрес используется владельцем.',
  unavailable:'Операцию не удалось выполнить. Повторите позже.',
};
export function Feedback({error,saved}:{error?:string;saved?:string}) {
  return <>
    {saved==='1' && <p className="tms-feedback" role="status">Изменения сохранены.</p>}
    {error&&<p className="tms-feedback tms-alert" role="alert">{error.startsWith('field:')?`Проверьте поле «${error.slice(6,100)}».`:Object.hasOwn(messages,error)?messages[error]:messages.unavailable}</p>}
  </>;
}
export function OptionList({values}:{values:Record<string,string>}) {
  return Object.entries(values).map(([value,title])=><option key={value} value={value}>{title}</option>);
}
export function Status({label,value}:{label:string;value:string}) {
  return <span className="crm-status" data-status={value}>{label}</span>;
}
function dateLabel(value:string|null) {
  return value?value.slice(0,10).split('-').reverse().join('.'):'—';
}
export { dateLabel };
export function PageTitle({title,caption,actions}:{title:string;caption?:string;actions?:React.ReactNode}) {
  return <header className="tms-title"><div><h1>{title}</h1>{caption&&<p>{caption}</p>}</div>{actions}</header>;
}
async function Input({field,value,person,order}:{field:Field;value:string;person:Principal;order?:Entry}) {
  const id='field-'+field.key;
  const required=field.required;
  if(field.type==='checklist') {
    const checked=value.split(',');
    const subject=order?.data.subject;
    return <fieldset className="tms-checklist"><legend>{field.label}</legend>
      <details open={subject==='carrier'}><summary>Чек-лист перевозчика</summary>{carrierChecks.map(([key,name])=>
        <label key={key}><input type="checkbox" name="carrier_checks" value={key} defaultChecked={subject==='carrier'&&checked.includes(key)}/>{name}</label>)}</details>
      <details open={subject==='customer'}><summary>Чек-лист заказчика</summary>{customerChecks.map(([key,name])=>
        <label key={key}><input type="checkbox" name="customer_checks" value={key} defaultChecked={subject==='customer'&&checked.includes(key)}/>{name}</label>)}</details>
    </fieldset>;
  }
  const references=field.type==='reference'||field.type==='contact' ? await options(person,field.target||'staff',field.key.includes('carrier_id')?['carrier','both']:undefined,value) : null;
  return <div className={field.type==='textarea'?'tms-field tms-span':'tms-field'}><label htmlFor={id}>{field.label}{required?' *':''}</label>
    {references ? <select name={field.key} id={id} defaultValue={value} required={required}><option value="">Выберите запись</option>
      {references.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
    </select> : field.type==='select' ? <select id={id} name={field.key} defaultValue={value} required={required}>
      <option value="">Выберите значение</option><OptionList values={field.options!}/>
    </select> : field.type==='textarea' ? <textarea id={id} name={field.key} defaultValue={value} required={required} maxLength={8000} rows={3}/> :
    <><input type={['url','email','date','time'].includes(field.type)?field.type:'text'} inputMode={['money','decimal'].includes(field.type)?'decimal':field.type==='count'?'numeric':undefined}
      id={id} name={field.key} defaultValue={value} required={required} maxLength={field.type==='url'?1600:300}
      list={field.key==='type'&&order?.kind==='documents'?'tms-document-types':undefined}/>
      {field.key==='type'&&order?.kind==='documents'&&<datalist id="tms-document-types">{Object.values(documentTypes).flat().map(name=><option key={name} value={name}/>)}</datalist>}</>}
  </div>;
}
export async function EntryForm({person,kind,entry,prefill}:{person:Principal;kind:string;entry?:Entry;prefill?:Partial<Entry>}) {
  const spec=modules[kind];
  const data=entry||prefill||{};
  const partyRoles=kind==='orders'?['customer','both']:['drivers','vehicles'].includes(kind)?['carrier','both']:undefined;
  const [parties,orders,staff]=await Promise.all([
    spec.party?options(person,'parties',partyRoles,data.party_id??undefined):[],
    spec.order?options(person,'orders',undefined,data.order_id??undefined):[],
    options(person,'staff',undefined,data.responsible_id??undefined),
  ]);
  const dated=(value:string|null|undefined)=>value?String(value).slice(0,10):'';
  const sections=spec.sections?Object.entries(spec.sections).filter(([key])=>key!=='history'&&key!=='documents'&&key!=='safety'&&(key!=='finance'||can(person,'finance'))):[['','']];
  return <form className="tms-form" action={persistEntry.bind(null,kind)}>
    <input type="hidden" name="id" value={entry?.id||''}/><input type="hidden" name="revision" value={entry?.revision??0}/>
    {data.lead_id&&<input type="hidden" name="lead_id" value={data.lead_id}/>}
    {kind==='orders'&&!can(person,'finance')&&<input type="hidden" name="model" value={data.data?.model||'service'}/>}
    <fieldset><legend>Карточка</legend><div className="tms-grid">
      <label>Название *<input name="title" required maxLength={180} defaultValue={data.title}/></label>
      <label>Статус<select name="status" defaultValue={data.status||Object.keys(spec.statuses)[0]}><OptionList values={spec.statuses}/></select></label>
      {spec.party&&<label>{spec.partyCaption||'Контрагент'}<select name="party_id" defaultValue={data.party_id||''}>
        <option value="">Выберите контрагента</option>{parties.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      {spec.order&&<label>Заказ<select name="order_id" defaultValue={data.order_id||''}><option value="">Выберите заказ</option>{orders.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
      <label>Ответственный<select name="responsible_id" defaultValue={data.responsible_id||person.id||''}>
        <option value="">Не назначен</option>{staff.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      {spec.date&&<label>{spec.date}<input type="date" name="day" defaultValue={dated(data.day)}/></label>}
      {spec.deadline&&<label>{spec.deadline}<input type="date" name="deadline" defaultValue={dated(data.deadline)}/></label>}
    </div></fieldset>
    {sections.map(([key,label])=><fieldset key={key} id={key||undefined}><legend>{label||'Дополнительные сведения'}</legend><div className="tms-grid">
      {spec.fields.filter(field=>(field.section||'')===key && (can(person,'finance')||!(kind==='orders'?sensitiveFinance:kind==='parties'?sensitivePartyFinance:[]).includes(field.key))).map(field=>
        <Input key={field.key} field={field} value={data.data?.[field.key]||''} person={person} order={data as Entry}/>)}
    </div></fieldset>)}
    {kind==='orders'&&entry&&<OrderAmounts data={entry.data}/>}
    <button type="submit" className="button">Сохранить</button>
  </form>;
}
export function OrderAmounts({data}:{data:Record<string,string>}) {
  if(!data.own_revenue||!data.own_cost) return null;
  const revenue=kopeks(data.own_revenue);
  const profit=revenue-kopeks(data.own_cost);
  return <dl className="tms-definitions"><div><dt>Валовая прибыль</dt><dd>{moneyLabel(profit)}</dd></div>
    <div><dt>Маржинальность</dt><dd>{revenue>0n?(Number(profit*10000n/revenue)/100).toLocaleString('ru-RU')+' %':'—'}</dd></div></dl>;
}
export function ArchiveForm({entry}:{entry:Entry}) {
  return <form action={changeArchive.bind(null,entry.kind)}>
    <input type="hidden" name="id" value={entry.id}/><input type="hidden" name="revision" value={entry.revision}/>
    <button name="restore" value={entry.archived_at?'true':'false'} className="button outline">{entry.archived_at?'Восстановить':'Архивировать'}</button>
  </form>;
}
export function RelatedList({kind,title,entries,query}:{kind:string;title:string;entries:Entry[];query?:string}) {
  return <section className="tms-panel">
    <div className="tms-panel-head"><h2>{title}</h2>{query&&<Link href={`/crm/workspace/${kind}/new?${query}`}>Добавить</Link>}</div>
    {entries.length?<ul className="tms-list">{entries.map(row=><li key={row.id}><Link href={`/crm/workspace/${kind}/${row.id}`}>{row.title}</Link><Status value={row.status} label={modules[kind].statuses[row.status]??row.status}/></li>)}</ul>:<p className="tms-muted">Связанных записей пока нет.</p>}
  </section>;
}
