import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireCrm } from '@/lib/crm';
import { can, mayWrite } from '@/lib/tms/access';
import { fileModules, filesFor, fileClassifications } from '@/lib/tms/files';
import { uploadAttachment } from '../../actions';
import { modules, orderTabs } from '@/lib/tms/catalog';
import { entryById, history, listEntries, moduleAccess, recordView, saleById, type Entry } from '@/lib/tms/store';
import { kopeks, moneyLabel, uuid } from '@/lib/tms/validation';
import { ArchiveForm, EntryForm, Feedback, OptionList, PageTitle, RelatedList, Status } from '../../ui';

type Search=Record<string,string|undefined>;
const optionalId=(input:string|undefined)=>uuid.safeParse(input).success?input:undefined;
function prefillEntry(kind:string,q:Search):Partial<Entry> {
  const data:Record<string,string>={};
  for(const key of ['role','type','category','template']) if(typeof q[key]==='string') data[key]=q[key]!.slice(0,160);
  return {kind,data,title:q.title?.slice(0,180)||(kind==='documents'?q.type?.slice(0,160):''),party_id:optionalId(q.party)??null,order_id:optionalId(q.order)??null};
}
export default async function WorkspaceDetail({params,searchParams}:{params:Promise<{area:string;id:string}>;searchParams:Promise<Search>}) {
  const actor=await requireCrm();
  const {area:kind,id}=await params;
  const q=await searchParams;
  if(!moduleAccess(actor,kind)) notFound();
  const spec=modules[kind];
  const path='/crm/workspace/'+kind;
  if(id==='new'){
    if(!mayWrite(actor,kind)) notFound();
    const prefill=prefillEntry(kind,q);
    if(kind==='orders' && optionalId(q.lead)){
      const lead=await saleById(actor,q.lead!);
      if(!lead||lead.payload.kind==='carrier') notFound();
      const v=lead.payload.values;
      prefill.lead_id=lead.id;
      prefill.party_id=lead.party_id;
      prefill.responsible_id=lead.responsible_id;
      prefill.title=[v.origin,v.destination].filter(Boolean).join(' → ');
      prefill.day=v.date||null;
      prefill.data={origin:v.origin||'',destination:v.destination||'',cargo:v.cargo||'',weight:v.weight||'',
        volume:v.volume||'',size:v.dimensions||'',conditions:v.conditions||'',note:v.comment||''};
    }
    return <><Link href={path}>← К реестру</Link><PageTitle title={'Новая запись · '+spec.singular}/><Feedback error={q.error}/><EntryForm person={actor} kind={kind} prefill={prefill}/></>;
  }
  if(!uuid.safeParse(id).success) notFound();
  const entry=await entryById(actor,kind,id);
  if(!entry) notFound();
  const linkedKinds=(kind==='orders'?['events','ledger','reviews','incidents','exceptions','policies','claims','documents','legal','tasks']:
    kind==='parties'?['orders','drivers','vehicles','reviews','policies','documents','ledger','tasks']:[])
    .filter(area=>moduleAccess(actor,area));
  const relationships=await Promise.all(linkedKinds.map(area=>listEntries(actor,area,kind==='orders'?{order:id,limit:12}:{party:id,limit:12})));
  await recordView(actor,kind,id);
  const audit=await history(actor,kind,id);
  const linkedAnchors:Record<string,string>={ledger:'finance',reviews:'safety',policies:'insurance',documents:'documents'};
  return <>
    <Link href={path}>← К реестру</Link>
    <PageTitle title={entry.title} caption={spec.singular+` № ${entry.number}`} actions={<div className="tms-actions">
      {kind==='parties'&&!entry.archived_at&&['customer','both'].includes(entry.data.role)&&mayWrite(actor,'orders')&&
        <Link className="button" href={`/crm/workspace/orders/new?party=${entry.id}`}>Создать заказ</Link>}
      <Status value={entry.status} label={spec.statuses[entry.status]||entry.status}/>{mayWrite(actor,kind)&&<ArchiveForm entry={entry}/>}
    </div>}/>
    <Feedback error={q.error} saved={q.saved}/>
    {kind==='orders'&&<nav className="tms-tabs" aria-label="Разделы заказа">{Object.entries(orderTabs)
      .filter(([key])=>key==='finance'?can(actor,'finance'):key==='safety'?can(actor,'security'):key==='documents'?can(actor,'documents'):true)
      .map(([key,label])=><a key={key} href={'#'+(linkedAnchors.reviews===key?'related-safety':key==='documents'?'related-documents':key)}>{label}</a>)}</nav>}
    {entry.lead_id&&can(actor,'sales')&&<p className="tms-form-note"><Link href={'/crm/'+entry.lead_id}>Исходная заявка</Link></p>}
    {entry.archived_at?<p className="tms-feedback">Запись в архиве. Для редактирования восстановите её.</p>:
      mayWrite(actor,kind)?<EntryForm person={actor} kind={kind} entry={entry}/>:<ReadOnlyCard entry={entry}/>}
    {kind==='events'&&entry.data.latitude&&entry.data.longitude&&<section className="tms-panel">
      <h2>Ручная точка маршрута</h2><p>{entry.data.latitude}, {entry.data.longitude}</p>
      <a href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(entry.data.latitude.replace(',','.'))}&mlon=${encodeURIComponent(entry.data.longitude.replace(',','.'))}`} target="_blank" rel="noopener noreferrer">Открыть точку на карте</a>
    </section>}
    {kind==='orders'&&entry.data.policy_id&&can(actor,'insurance')&&<OrderInsurance actor={actor} order={entry}/>}
    {kind==='claims'&&<section className="tms-panel"><h2>Непокрытый убыток</h2>
      <p>{moneyLabel(kopeks(entry.data.damage)>kopeks(entry.data.paid)?kopeks(entry.data.damage)-kopeks(entry.data.paid):0n)}</p></section>}
    {kind==='policies'&&<PolicySummary actor={actor} entry={entry}/>}
    {kind==='campaigns'&&<CampaignSummary entry={entry}/>}
    {kind==='documents'&&<div className="tms-actions">{safeHttps(entry.data.url)&&<a href={entry.data.url} target="_blank" rel="noopener noreferrer">Открыть документ</a>}
      {safeHttps(entry.data.download)&&<a href={entry.data.download} target="_blank" rel="noopener noreferrer" download>Скачать файл</a>}</div>}
    {linkedKinds.map((area,index)=><div key={area} id={linkedAnchors[area]?'related-'+linkedAnchors[area]:undefined}>
      <RelatedList kind={area} title={modules[area].title} entries={relationships[index]} query={mayWrite(actor,area)?new URLSearchParams(kind==='orders'?{order:id,...(entry.party_id?{party:entry.party_id}:{})}:{party:id}).toString():undefined}/>
    </div>)}
    {fileModules.has(kind)&&<Attachments actor={actor} entry={entry}/>}
    <section id="history" className="tms-panel"><h2>История изменений</h2>
      {audit.length===0?<p>Изменений пока нет.</p>:<ol className="tms-audit">{audit.map(event=><li key={event.id}>
        <time dateTime={event.occurred_at.toISOString()}>{event.occurred_at.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})}</time>
        <strong>{({created:'Создание',updated:'Изменение',archived:'Архивирование',restored:'Восстановление',read:'Просмотр','file-added':'Добавлен файл','file-read':'Скачан файл',automation:'Автоматизация','csv-import':'Импорт CSV'} as Record<string,string>)[event.event]||event.event}</strong>
        <span>{event.actor}</span>
        <Changes before={event.previous} after={event.current} kind={kind}/>
      </li>)}</ol>}
    </section>
  </>;
}
function safeHttps(value:string|undefined){try{return !!value&&new URL(value).protocol==='https:';}catch{return false;}}
async function PolicySummary({actor,entry}:{actor:Awaited<ReturnType<typeof requireCrm>>;entry:Entry}) {
  // This rollup uses only the policy's recorded payouts.
  const {queryPostgres}=await import('@/lib/postgres-store.mjs');
  if(!can(actor,'insurance')) return null;
  const [row]=(await queryPostgres<{paid:string}>(`
    SELECT COALESCE(sum(NULLIF(data->>'paid','')::numeric),0)::text AS paid
    FROM fortrace_tms_records WHERE kind='claims' AND data->>'policy_id'=$1 AND archived_at IS NULL
  `,[entry.id])).rows;
  const limit=kopeks(entry.data.total_limit),paid=kopeks(row.paid);
  return <section className="tms-panel"><h2>Использование лимита</h2><dl className="tms-definitions">
    <div><dt>Выплаты</dt><dd>{moneyLabel(paid)}</dd></div>
    <div><dt>Остаток совокупного лимита</dt><dd>{limit?moneyLabel(limit>paid?limit-paid:0n):'Лимит не указан'}</dd></div>
  </dl></section>;
}
function CampaignSummary({entry}:{entry:Entry}) {
  const d=entry.data,n=(key:string)=>Number(d[key]||0),m=(key:string)=>Number(kopeks(d[key]))/100;
  const ratio=(a:number,b:number,percent=false)=>b?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(a/b*(percent?100:1))+(percent?' %':''):'—';
  const spend=m('spend');
  const metrics=[
    ['CPM',ratio(spend*1000,n('impressions'))],['CPC',ratio(spend,n('clicks'))],['CTR',ratio(n('clicks'),n('impressions'),true)],
    ['CPL',ratio(spend,n('leads'))],['CAC',ratio(spend,n('customers'))],['CPA заказа',ratio(spend,n('orders'))],
    ['Конверсия сайта',ratio(n('leads'),n('visits'),true)],['Лид → клиент',ratio(n('customers'),n('leads'),true)],
    ['Клиент → заказ',ratio(n('orders'),n('customers'),true)],['ROAS',ratio(m('revenue'),spend,true)],
    ['ROMI по валовой прибыли',d.gross?ratio(m('gross')-spend,spend,true):'—'],
    ['План / факт расходов',moneyLabel(kopeks(d.budget))+' / '+moneyLabel(kopeks(d.spend))],['Повторные заказы',String(n('repeats'))],
  ];
  return <section className="tms-panel"><h2>Показатели кампании</h2><dl className="tms-definitions">
    {metrics.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}
function Changes({before,after,kind}:{before:unknown;after:unknown;kind:string}) {
  if(!before||!after||typeof before!=='object'||typeof after!=='object') return null;
  const unpack=(item:object)=>({...(item as Entry).data,status:(item as Entry).status,title:(item as Entry).title});
  const a=unpack(before),b=unpack(after);
  const keys=Array.from(new Set([...Object.keys(a),...Object.keys(b)])).filter(key=>a[key as keyof typeof a]!==b[key as keyof typeof b]);
  if(!keys.length) return null;
  const name=(key:string)=>key==='status'?'Статус':key==='title'?'Название':modules[kind].fields.find(field=>field.key===key)?.label||key;
  return <details><summary>Поля и значения</summary><dl className="tms-definitions">{keys.map(key=><div key={key}><dt>{name(key)}</dt>
    <dd>{a[key as keyof typeof a]||'—'} → {b[key as keyof typeof b]||'—'}</dd></div>)}</dl></details>;
}

async function Attachments({actor,entry}:{actor:Awaited<ReturnType<typeof requireCrm>>;entry:Entry}) {
  const items=await filesFor(actor,entry.kind,entry.id);
  return <section className="tms-panel" id="attachments"><h2>Вложения</h2>
    {items.length>0&&<ul className="tms-list">{items.map(item=><li key={item.id}>
      <a href={`/crm/workspace/${entry.kind}/${entry.id}/files/${item.id}`}>{item.name}</a>
      <span>{Math.ceil(item.bytes/1024)} КБ</span></li>)}</ul>}
    {!entry.archived_at&&mayWrite(actor,entry.kind)&&<form className="tms-actions" action={uploadAttachment.bind(null,entry.kind,entry.id)}>
      <label>Файл до 2 МБ<input type="file" name="attachment" accept="application/pdf,image/png,image/jpeg,image/webp" required/></label>
      <label>Доступ<select name="visibility"><OptionList values={Object.fromEntries(Object.entries(fileClassifications).filter(([access])=>access==='module'||can(actor,access)))}/></select></label>
      <button className="button outline" type="submit">Прикрепить</button>
    </form>}
  </section>;
}

async function OrderInsurance({actor,order}:{actor:Awaited<ReturnType<typeof requireCrm>>;order:Entry}) {
  const policy=await entryById(actor,'policies',order.data.policy_id);
  if(!policy) return null;
  const [whole,fraction='']= (policy.data.rate||'0').split('.');
  const rate=BigInt(whole)*10_000n+BigInt(fraction.padEnd(4,'0'));
  const cost=kopeks(order.data.cargo_value);
  const estimate=(cost*rate+500_000n)/1_000_000n;
  return <section className="tms-panel"><div className="tms-panel-head"><h2>Страхование груза</h2>
    <Link href={'/crm/workspace/policies/'+policy.id}>{policy.title}</Link></div>
    <dl className="tms-definitions"><div><dt>Тариф</dt><dd>{policy.data.rate?policy.data.rate+' %':'Не указан'}</dd></div>
      <div><dt>Ориентировочная стоимость</dt><dd>{cost&&policy.data.rate?moneyLabel(estimate):'—'}</dd></div></dl>
    <p className="tms-muted">Оценка рассчитана по сохранённому тарифу. Стоимость подтверждает страховщик.</p>
  </section>;
}

function ReadOnlyCard({entry}:{entry:Entry}) {
  const spec=modules[entry.kind];
  return <section className="tms-panel"><h2>Данные карточки</h2><dl className="tms-definitions">
    {entry.party_title&&<div><dt>Контрагент</dt><dd>{entry.party_title}</dd></div>}
    {spec.date&&entry.day&&<div><dt>{spec.date}</dt><dd>{entry.day}</dd></div>}
    {spec.deadline&&entry.deadline&&<div><dt>{spec.deadline}</dt><dd>{entry.deadline}</dd></div>}
    {spec.fields.filter(field=>entry.data[field.key]&&field.type!=='reference'&&field.type!=='contact').map(field=><div key={field.key}>
      <dt>{field.label}</dt><dd>{field.options?.[entry.data[field.key]]||entry.data[field.key]}</dd></div>)}
  </dl></section>;
}
