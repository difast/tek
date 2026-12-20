import { metrikaId } from '@/lib/analytics-config';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireCrm } from '@/lib/crm';
import { can, mayWrite } from '@/lib/tms/access';
import { channelNames, documentTypes, modules, salesStages, securityResources } from '@/lib/tms/catalog';
import { listEmployees } from '@/lib/tms/staff';
import { auditLog, listEntries, listSales, moduleAccess, savedViews, type Entry } from '@/lib/tms/store';
import { notices, noticePreferences } from '@/lib/tms/reporting';
import { date, kopeks, moneyLabel } from '@/lib/tms/validation';
import { roles, type Principal } from '@/lib/tms/access';
import { chooseView, markNotice, persistEmployee, saveNotices } from '../actions';
import { dateLabel, Feedback, OptionList, PageTitle, Status } from '../ui';
import { Reports } from '../../dashboard/reports';

type Params=Record<string,string|string[]|undefined>;
const one=(params:Params,key:string)=>typeof params[key]==='string'?(params[key] as string):'';
const PAGE=30;
function pagination(base:string,params:URLSearchParams,page:number,next:boolean) {
  function href(number:number) {
    const query=new URLSearchParams(params);query.set('page',String(number));return base+'?'+query;
  }
  return (page>1||next)&&<nav className="tms-pagination" aria-label="Страницы">
    {page>1&&<Link href={href(page-1)}>Назад</Link>}<span>Страница {page}</span>{next&&<Link href={href(page+1)}>Далее</Link>}
  </nav>;
}
const groups:Record<string,[string,string][]>={
  counterparties:[['parties','Контрагенты'],['drivers','Водители'],['vehicles','Транспорт']],
  logistics:[['events','События'],['orders','Перевозки'],['map','Карта']],
  security:[['reviews','Проверки'],['incidents','Инциденты'],['exceptions','Исключения'],['resources','Справочник источников']],
  insurance:[['policies','Полисы и лимиты'],['claims','Страховые случаи']],
  marketing:[['campaigns','Кампании'],['channels','Каналы'],['tasks','Задачи']],
  finance:[['ledger','Платежи и задолженность'],['report','Сводка и P&L']],
};
export default async function WorkspaceArea({params,searchParams}:{params:Promise<{area:string}>;searchParams:Promise<Params>}) {
  const actor=await requireCrm();
  const {area}=await params,p=await searchParams;
  if(area==='audit') return <Audit actor={actor} query={one(p,'q').slice(0,150)}/>;
  if(area==='staff') return <Staff actor={actor} selected={one(p,'id')} params={p}/>;
  if(area==='notifications') return <Notices actor={actor} all={one(p,'all')==='1'}/>;
  if(area==='search') return <Search actor={actor} query={one(p,'q').trim().slice(0,150)}/>;
  if(area==='analytics'||area==='finance'&&one(p,'tab')==='report') {
    if(!can(actor,area==='analytics'?'analytics':'finance')) notFound();
    return <Reports actor={actor} params={p} view={area}/>;
  }
  if(area==='integrations') {
    if(!can(actor,'settings')) notFound();
    return <Integrations/>;
  }
  if(area==='sales') {
    if(!can(actor,'sales')) notFound();
    return <Sales actor={actor} params={p}/>;
  }
  const choices=(groups[area]||[]).filter(([kind])=>kind==='report'||kind==='resources'&&can(actor,'security')||kind==='map'&&can(actor,'logistics')||moduleAccess(actor,kind));
  const chosen=choices.some(([id])=>id===one(p,'tab'))?one(p,'tab'):choices[0]?.[0];
  if(chosen==='resources') return <Resources actor={actor}/>;
  if(chosen==='map') return <LogisticsMap actor={actor}/>;
  const kind=chosen||area;
  if(!moduleAccess(actor,kind)) notFound();
  return <Registry actor={actor} kind={kind} area={area} params={p} tabs={choices}/>;
}
function Sections({area,tabs,selected}:{area:string;tabs:[string,string][];selected:string}) {
  if(tabs.length<2) return null;
  return <nav className="tms-tabs" aria-label="Разделы">{tabs.map(([id,label])=>
    <Link key={id} aria-current={id===selected?'page':undefined} href={`/crm/workspace/${area}?tab=${id}`}>{label}</Link>)}</nav>;
}
function categoryOptions(kind:string) {
  return modules[kind].fields.find(field=>['category','role','type'].includes(field.key)&&field.options)?.options??{};
}
async function Registry({actor,kind,area,params,tabs}:{actor:Principal;kind:string;area:string;params:Params;tabs:[string,string][]}) {
  const spec=modules[kind];
  const q=one(params,'q').trim().slice(0,150);
  const status=Object.hasOwn(spec.statuses,one(params,'status'))?one(params,'status'):'';
  const categories=categoryOptions(kind);
  const category=Object.hasOwn(categories,one(params,'category'))?one(params,'category'):'';
  const mode=['kanban','calendar'].includes(one(params,'mode'))&&['orders','events'].includes(kind)?one(params,'mode'):kind==='ledger'&&one(params,'mode')==='calendar'?'calendar':'table';
  const byDeadline=kind==='ledger'&&mode==='calendar';
  const from=date.safeParse(one(params,'from')).success?one(params,'from'):'';
  const to=date.safeParse(one(params,'to')).success?one(params,'to'):'';
  const page=/^\d{1,4}$/.test(one(params,'page'))?Math.max(1,Number(one(params,'page'))):1;
  const sort=['old','due'].includes(one(params,'sort'))?one(params,'sort'):'new';
  const archived=one(params,'archive')==='1';
  const query=new URLSearchParams({q,status,category,sort,mode,from,to,...(archived?{archive:'1'}:{}),...(tabs.length?{tab:kind}:{})});
  const path='/crm/workspace/'+area;
  const [rows,views]=await Promise.all([
    listEntries(actor,kind,{q,status,category,archived,sort:byDeadline?'due':sort,from,to,byDeadline,offset:(page-1)*PAGE,limit:PAGE+1}),
    savedViews(actor,kind),
  ]);
  return <>
    <PageTitle title={spec.title} actions={<div className="tms-actions">
      <Link href={`/crm/workspace/${kind}/export?${query}`}>Скачать CSV</Link>
      {kind==='parties'&&mayWrite(actor,kind)&&<Link href="/crm/workspace/parties/import">Импорт CSV</Link>}
      {mayWrite(actor,kind)&&<Link className="button" href={`/crm/workspace/${kind}/new`}>Добавить</Link>}
    </div>}/>
    <Sections area={area} tabs={tabs} selected={kind}/>
    {kind==='ledger'&&<nav className="tms-tabs" aria-label="Платежи">
      <Link href="/crm/workspace/finance?tab=ledger&category=receipt&sort=due">Дебиторская задолженность</Link>
      <Link href="/crm/workspace/finance?tab=ledger&category=payable&sort=due">Кредиторская задолженность</Link>
      <Link href="/crm/workspace/finance?tab=ledger&mode=calendar" aria-current={byDeadline?'page':undefined}>Платёжный календарь</Link>
    </nav>}
    <Feedback error={one(params,'error')} saved={one(params,'saved')}/>
    <form className="tms-filters" method="get">
      {tabs.length>0&&<input type="hidden" name="tab" value={kind}/>}
      <label>Поиск<input type="search" name="q" defaultValue={q} placeholder="Номер или название"/></label>
      <label>Статус<select name="status" defaultValue={status}><option value="">Все</option><OptionList values={spec.statuses}/></select></label>
      {Object.keys(categories).length>0&&<label>Категория<select name="category" defaultValue={category}><option value="">Все</option><OptionList values={categories}/></select></label>}
      <label>Порядок<select name="sort" defaultValue={sort}><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="due">По сроку</option></select></label>
      {['orders','events','ledger'].includes(kind)&&<label>Вид<select name="mode" defaultValue={mode}><option value="table">Таблица</option>{kind!=='ledger'&&<option value="kanban">Доска</option>}<option value="calendar">Календарь</option></select></label>}
      {spec.date&&<><label>{byDeadline?'Срок с':'Дата с'}<input type="date" name="from" defaultValue={from}/></label><label>{byDeadline?'Срок по':'Дата по'}<input type="date" name="to" defaultValue={to}/></label></>}
      <label className="tms-inline"><input type="checkbox" name="archive" value="1" defaultChecked={archived}/>Архив</label>
      <button className="button" type="submit">Применить</button>
    </form>
    <details className="tms-prefs"><summary>Сохранённые представления</summary>
      {views.length>0&&<ul className="tms-list">{views.map(view=><li key={view.name}><Link href={path+'?'+new URLSearchParams({...view.criteria,tab:kind})}>{view.name}</Link>
        <form action={chooseView.bind(null,kind)}><input type="hidden" name="filters" value={query.toString()}/><input type="hidden" name="name" value={view.name}/><button className="tms-toggle" name="remove" value="yes" type="submit">Удалить</button></form></li>)}</ul>}
      <form action={chooseView.bind(null,kind)} className="tms-actions"><input type="hidden" name="filters" value={query.toString()}/>
        <label>Название<input name="name" type="text" maxLength={60} required/></label><button className="button outline" name="remove" value="no" type="submit">Сохранить фильтры</button></form>
    </details>
    {rows.length===0?<div className="tms-empty">По выбранным условиям записей нет.</div>:mode==='kanban'?
      <Board kind={kind} rows={rows.slice(0,PAGE)}/>:mode==='calendar'?<Calendar kind={kind} rows={rows.slice(0,PAGE)}/>:<RecordsTable kind={kind} rows={rows.slice(0,PAGE)}/>}
    {pagination(path,query,page,rows.length>PAGE)}
    {kind==='documents'&&mayWrite(actor,kind)&&<details className="tms-prefs"><summary>Библиотека видов документов</summary>
      {Object.entries(documentTypes).map(([key,types])=><section key={key}><h2>{categories[key]}</h2><ul className="tms-list">
        {types.map(type=><li key={type}><Link href={'/crm/workspace/documents/new?'+new URLSearchParams({type,category:key,template:'yes'})}>{type}</Link></li>)}
      </ul></section>)}</details>}
    {kind==='channels'&&mayWrite(actor,kind)&&<details className="tms-prefs"><summary>Добавить канал из справочника</summary>
      {Object.entries(channelNames).map(([key,names])=><section key={key}><h2>{categories[key]}</h2><ul className="tms-list">
        {names.map(title=><li key={title}><Link href={'/crm/workspace/channels/new?'+new URLSearchParams({title,category:key})}>{title}</Link></li>)}
      </ul></section>)}</details>}
  </>;
}
function RecordsTable({kind,rows}:{kind:string;rows:Entry[]}) {
  const spec=modules[kind];
  return <div className="crm-table-wrap" role="region" tabIndex={0} aria-label={spec.title}><table>
    <thead><tr><th scope="col">Запись</th><th scope="col">Статус</th><th scope="col">{kind==='orders'?'Маршрут':'Связь'}</th><th scope="col">Ответственный</th><th scope="col">Срок</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.id}><th scope="row"><Link href={`/crm/workspace/${kind}/${row.id}`}>{row.title}</Link><small>№ {row.number}</small></th>
      <td><Status label={spec.statuses[row.status]||row.status} value={row.status}/></td>
      <td>{kind==='orders'?[row.data.origin,row.data.destination].filter(Boolean).join(' → '):row.party_title|| (row.order_number?`Заказ № ${row.order_number}`:'—')}</td>
      <td>{row.responsible_name||'—'}</td><td>{dateLabel(row.deadline||row.day)}</td></tr>)}</tbody>
  </table></div>;
}
function Board({kind,rows}:{kind:string;rows:Entry[]}) {
  const stages=Object.entries(modules[kind].statuses);
  return <div className="tms-board" tabIndex={0} role="region" aria-label="Доска статусов">{stages.map(([key,label])=>{
    const matching=rows.filter(row=>row.status===key);
    return <section key={key}><h2>{label} <small>{matching.length}</small></h2>
      {matching.map(row=><Link key={row.id} href={`/crm/workspace/${kind}/${row.id}`}>{row.title}<small>{row.party_title||dateLabel(row.day)}</small></Link>)}
    </section>;
  })}</div>;
}
function Calendar({kind,rows}:{kind:string;rows:Entry[]}) {
  const days=new Map<string,{entry:Entry;label:string}[]>();
  for(const item of rows) {
    const schedule=kind==='ledger'?[[item.deadline,modules.ledger.statuses[item.status]+' · '+moneyLabel(kopeks(item.data.amount))]]:[
      [item.day,kind==='orders'?'Загрузка':'Событие'],
      ...(item.deadline?[[item.deadline,kind==='orders'?'Доставка':'Контрольный срок']]:[]),
    ];
    for(const [day,label] of schedule) {
      const key=day||'';
      if(!label) continue;
      days.set(key,[...(days.get(key)||[]),{entry:item,label}]);
    }
  }
  return <div className="tms-calendar">{[...days.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([day,list])=>
    <section className="tms-panel" key={day}><h2>{day?dateLabel(day):'Дата не назначена'}</h2><ul className="tms-list">
      {list.map(({entry,label})=><li key={entry.id+label}><Link href={`/crm/workspace/${kind}/${entry.id}`}>{entry.title}</Link><span>{label}</span></li>)}
    </ul></section>)}</div>;
}
async function Sales({actor,params}:{actor:Principal;params:Params}) {
  const page=/^\d{1,4}$/.test(one(params,'page'))?Math.max(1,Number(one(params,'page'))):1;
  const q=one(params,'q').trim().slice(0,150),stage=Object.hasOwn(salesStages,one(params,'stage'))?one(params,'stage'):'';
  const view=one(params,'mode')==='board'?'board':'table';
  const items=await listSales(actor,{q,stage,offset:(page-1)*PAGE,limit:PAGE+1});
  const rows=items.slice(0,PAGE);
  function title(row:typeof rows[number]) { return row.party_title||row.payload.values.company||row.payload.values.phone||'Заявка'; }
  return <>
    <PageTitle title="Клиенты и продажи" actions={mayWrite(actor,'parties')&&<Link className="button" href="/crm/workspace/parties/new?role=customer">Добавить клиента</Link>}/>
    <nav className="tms-tabs" aria-label="Клиенты и продажи"><Link aria-current="page" href="/crm/workspace/sales">Воронка</Link><Link href="/crm/workspace/parties?category=customer">База клиентов</Link>{moduleAccess(actor,'tasks')&&<Link href="/crm/workspace/tasks">Задачи и контакты</Link>}</nav>
    <form className="tms-filters"><label>Поиск<input type="search" name="q" defaultValue={q}/></label>
      <label>Этап<select name="stage" defaultValue={stage}><option value="">Все</option><OptionList values={salesStages}/></select></label>
      <label>Представление<select name="mode" defaultValue={view}><option value="table">Таблица</option><option value="board">Доска</option></select></label>
      <button className="button" type="submit">Применить</button></form>
    {!rows.length?<div className="tms-empty">Лиды по выбранным условиям отсутствуют.</div>:view==='board'?
      <div className="tms-board" role="region" aria-label="Доска продаж" tabIndex={0}>{Object.entries(salesStages).map(([key,name])=><section key={key}><h2>{name}</h2>{rows.filter(row=>row.stage===key).map(row=><Link key={row.id} href={'/crm/'+row.id}>{title(row)}<small>{dateLabel(row.next_contact)}</small></Link>)}</section>)}</div>:
      <div className="crm-table-wrap"><table><thead><tr><th>Лид</th><th>Этап</th><th>Маршрут</th><th>Следующий контакт</th></tr></thead><tbody>
        {rows.map(row=><tr key={row.id}><th scope="row"><Link href={'/crm/'+row.id}>{title(row)}</Link></th><td>{salesStages[row.stage as keyof typeof salesStages]}</td>
          <td>{[row.payload.values.origin,row.payload.values.destination].filter(Boolean).join(' → ')||'—'}</td><td>{dateLabel(row.next_contact)}</td></tr>)}</tbody></table></div>}
    {pagination('/crm/workspace/sales',new URLSearchParams({q,stage,mode:view}),page,items.length>PAGE)}
  </>;
}
async function Staff({actor,selected,params}:{actor:Principal;selected:string;params:Params}) {
  if(!can(actor,'staff')) notFound();
  const employees=await listEmployees();
  const current=employees.find(person=>person.id===selected);
  return <><PageTitle title="Сотрудники и права доступа" actions={<Link className="button" href="/crm/workspace/staff">Добавить сотрудника</Link>}/>
    <Feedback error={one(params,'error')} saved={one(params,'saved')}/>
    <div className="tms-columns"><section className="tms-panel"><h2>Сотрудники</h2><ul className="tms-list">
      {employees.map(person=><li key={person.id}><Link href={'/crm/workspace/staff?id='+person.id}>{person.name}<small>{person.email}</small></Link><span>{person.disabled?'Отключён':person.role_keys.map(role=>roles[role]).join(', ')}</span></li>)}
    </ul>{employees.length===0&&<p>Сотрудники ещё не добавлены.</p>}</section>
    <form className="tms-form" action={persistEmployee}><h2>{current?'Изменить сотрудника':'Новый сотрудник'}</h2><input type="hidden" name="id" value={current?.id||''}/>
      <label>Имя<input name="name" defaultValue={current?.name} required maxLength={120}/></label><label>Электронная почта<input type="email" name="email" defaultValue={current?.email} required/></label>
      <label>{current?'Новый пароль, если меняется':'Пароль от 16 символов'}<input type="password" name="password" minLength={16} maxLength={128} required={!current} autoComplete="new-password"/></label>
      <label>Доступ<select name="disabled" defaultValue={String(current?.disabled??false)}><option value="false">Разрешён</option><option value="true">Заблокирован</option></select></label>
      <fieldset className="tms-checklist"><legend>Роли</legend>{Object.entries(roles).map(([key,label])=><label key={key}>
        <input type="checkbox" name="roles" value={key} defaultChecked={current?.role_keys.includes(key as keyof typeof roles)}/>{label}</label>)}</fieldset>
      <button type="submit" className="button">Сохранить</button>
    </form></div></>;
}
async function Notices({actor,all}:{actor:Principal;all:boolean}) {
  const [items,muted]=await Promise.all([notices(actor),noticePreferences(actor)]);
  const rows=items.filter(row=>all||!row.seen);
  const categories=[['sales','Продажи'],['events','Логистические события'],['orders','Заказы'],['reviews','Проверки'],['incidents','Инциденты'],['drivers','Водители'],['vehicles','Транспорт'],['policies','Полисы'],['claims','Страховые случаи'],['ledger','Платежи'],['documents','Документы'],['legal','Юридические дела'],['campaigns','Маркетинг'],['tasks','Задачи']];
  return <><PageTitle title="Уведомления" actions={<Link href={'/crm/workspace/notifications'+(all?'':'?all=1')}>{all?'Только непрочитанные':'Показать прочитанные'}</Link>}/>
    {rows.length===0?<p className="tms-empty">На текущий момент уведомлений нет.</p>:<ul className="tms-list tms-panel">
      {rows.map(row=><li key={row.id}><Link href={row.path}>{row.title}</Link>{row.deadline&&<span>{dateLabel(row.deadline)}</span>}
        {row.seen?<span>Прочитано</span>:<form action={markNotice}><button className="tms-toggle" name="notice" value={row.id}>Прочитано</button></form>}</li>)}
    </ul>}
    <details className="tms-prefs"><summary>Личные настройки</summary><form action={saveNotices}>
      <fieldset className="tms-checklist"><legend>Скрытые категории</legend>{categories.map(([value,label])=><label key={value}>
        <input type="checkbox" name="muted" value={value} defaultChecked={muted.includes(value)}/>{label}</label>)}</fieldset>
      <p className="tms-muted">Критические уведомления всегда видны.</p><button className="button" type="submit">Сохранить настройки</button>
    </form></details></>;
}
async function Resources({actor}:{actor:Principal}) {
  const custom=can(actor,'settings')?await listEntries(actor,'settings',{category:'resource',status:'active'}):[];
  return <><PageTitle title="Источники проверки"/>
    <Sections area="security" tabs={groups.security} selected="resources"/>
    <ul className="tms-list tms-panel">{[...Object.entries(securityResources),...custom.map(row=>[row.title,row.data.url])].filter(([,url])=>url).map(([title,url],i)=>
      <li key={url+i}><a href={url} target="_blank" rel="noopener noreferrer">{title}</a></li>)}</ul>
  </>;
}
function Integrations() {
  return <><PageTitle title="Интеграции"/><ul className="tms-list tms-panel">
    <li><span>Почтовые уведомления о заявках</span><span>{process.env.SMTP_HOST&&process.env.SMTP_FROM&&process.env.LEADS_NOTIFY_TO?'SMTP настроен':'SMTP не настроен'}</span></li>
    <li><span>Яндекс Метрика сайта</span><span>{metrikaId?'Счётчик настроен':'Счётчик не настроен'}</span></li>
    <li><span>АТИ.СУ, маршрутизация и GPS</span><span>Ручной ввод</span></li>
    <li><span>ЭДО, ГИС ЭПД и Telegram</span><span>Подключение не настроено</span></li>
    <li><span>Яндекс Директ, Авито и телефония</span><span>Ручной ввод показателей</span></li>
  </ul></>;
}
async function Search({actor,query}:{actor:Principal;query:string}) {
  const kinds=Object.keys(modules).filter(kind=>moduleAccess(actor,kind));
  const [rows,sales]=query.length>=2?await Promise.all([
    Promise.all(kinds.map(kind=>listEntries(actor,kind,{q:query,limit:5}))),
    can(actor,'sales')?listSales(actor,{q:query,stage:'',offset:0,limit:5}):[],
  ]):[[],[]];
  return <><PageTitle title="Поиск по CRM" caption={query||'Введите минимум два символа в поиске рабочего пространства.'}/>
    {query.length>=2&&!(rows.some(group=>group.length)||sales.length)&&<p className="tms-empty">По этому запросу записей нет.</p>}
    {sales.length>0&&<section className="tms-panel"><h2>Заявки</h2><ul className="tms-list">{sales.map(row=><li key={row.id}>
      <Link href={'/crm/'+row.id}>{row.party_title||row.payload.values.company||row.payload.values.phone||'Заявка'}</Link></li>)}</ul></section>}
    {rows.map((items,index)=>items.length>0&&<section className="tms-panel" key={kinds[index]}><h2>{modules[kinds[index]].title}</h2><ul className="tms-list">
      {items.map(row=><li key={row.id}><Link href={`/crm/workspace/${row.kind}/${row.id}`}>{row.title}</Link></li>)}</ul></section>)}
  </>;
}

async function LogisticsMap({actor}:{actor:Principal}) {
  const events=(await listEntries(actor,'events',{limit:150})).filter(item=>item.data.latitude&&item.data.longitude);
  return <><PageTitle title="Карта перевозок" caption="Точки, которые внесли сотрудники в событиях перевозок."/>
    <Sections area="logistics" tabs={groups.logistics} selected="map"/>
    {events.length?<ul className="tms-list tms-panel">{events.map(event=><li key={event.id}>
      <Link href={'/crm/workspace/events/'+event.id}>{event.title}</Link><span>{event.data.location||event.data.latitude+', '+event.data.longitude}</span>
      <a href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(event.data.latitude.replace(',','.'))}&mlon=${encodeURIComponent(event.data.longitude.replace(',','.'))}`} target="_blank" rel="noopener noreferrer">Показать точку</a>
    </li>)}</ul>:<p className="tms-empty">Добавьте координаты в карточке логистического события, чтобы открыть его на карте.</p>}
  </>;
}

async function Audit({actor,query}:{actor:Principal;query:string}) {
  if(!can(actor,'staff')) notFound();
  const rows=await auditLog(actor,query);
  return <><PageTitle title="Журнал аудита" caption="Последние 150 операций по выбранным условиям."/>
    <form className="tms-filters"><label>Запись, действие или сотрудник<input name="q" type="search" maxLength={150} defaultValue={query}/></label><button className="button">Найти</button></form>
    {rows.length?<div className="crm-table-wrap" tabIndex={0}><table><thead><tr><th>Время МСК</th><th>Сотрудник</th><th>Запись</th><th>Операция</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><td>{row.occurred_at.toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})}</td>
        <td>{row.actor}</td><td>{modules[row.kind]?<Link href={`/crm/workspace/${row.kind}/${row.entity_id}`}>{modules[row.kind].singular}</Link>:row.kind==='sales'?<Link href={'/crm/'+row.entity_id}>Заявка</Link>:'Сотрудник'}</td>
        <td>{({created:'Создана',updated:'Изменена',archived:'В архиве',restored:'Восстановлена',read:'Просмотрена','file-added':'Прикреплён файл','file-read':'Скачан файл','csv-import':'Импорт CSV',stage:'Изменён этап',automation:'Автоматизация',inbox:'Обновлена заявка','order-created':'Создан заказ'} as Record<string,string>)[row.event]||row.event}</td></tr>)}</tbody></table></div>:<p className="tms-empty">Подходящих записей пока нет.</p>}
  </>;
}
