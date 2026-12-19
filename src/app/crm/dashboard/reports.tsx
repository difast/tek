import Link from 'next/link';
import { can, type Principal } from '@/lib/tms/access';
import { salesStages } from '@/lib/tms/catalog';
import { extrasReport, financeReport, notices, operationsReport, period, precedingPeriod, salesReport } from '@/lib/tms/reporting';
import { options } from '@/lib/tms/store';
import { kopeks, moneyLabel, uuid } from '@/lib/tms/validation';
import { dateLabel, PageTitle } from '../workspace/ui';

type Filter=Record<string,string|string[]|undefined>;
const val=(params:Filter,key:string)=>typeof params[key]==='string'?(params[key] as string):'';
const id=(params:Filter,key:string)=>uuid.safeParse(val(params,key)).success?val(params,key):null;

export async function Reports({actor,params,view}:{actor:Principal;params:Filter;view:'dashboard'|'analytics'|'finance'}) {
  const range=period(val(params,'period'),val(params,'from'),val(params,'to'));
  const filters={person:id(params,'person'),party:id(params,'party'),channel:id(params,'channel'),region:val(params,'region').trim().slice(0,100)};
  const finances=can(actor,'finance');
  const comparisonRange=precedingPeriod(range);
  const operations=can(actor,'orders');
  const sales=can(actor,'sales');
  const [oper,funnel,finance,alerts,extra,people,parties,channels,comparison]=await Promise.all([
    operations?operationsReport(actor,range,filters):null,sales?salesReport(actor,range,filters):null,
    finances?financeReport(range,filters):null,notices(actor),
    extrasReport(range,[...(can(actor,'insurance')?['claims']:[]),...(can(actor,'legal')?['legal']:[]),...(can(actor,'security')?['reviews','incidents']:[])]),
    options(actor,'staff',undefined,filters.person??undefined),options(actor,'parties',undefined,filters.party??undefined),
    can(actor,'marketing')?options(actor,'channels',undefined,filters.channel??undefined):[],
    finances?financeReport(comparisonRange,filters):null,
  ]);
  const report=oper?.report;
  const rows:[string,string|number][]=[];
  if(funnel) rows.push(['Новые лиды',funnel.find(item=>item.stage==='new')?.value||0]);
  if(report) rows.push(['Активные перевозки',report.active],['Доставлено',report.delivered],['Проблемные перевозки',report.problem]);
  if(finance) rows.push(
    ['Оборот заказов',finance.orders.turnover!==null?moneyLabel(kopeks(finance.orders.turnover)):'—'],
    ['Собственная выручка',moneyLabel(finance.revenue)],['Вознаграждение',finance.orders.fee!==null?moneyLabel(kopeks(finance.orders.fee)):'—'],
    ['Валовая прибыль',moneyLabel(finance.gross)],['Чистая прибыль',moneyLabel(finance.net)],
    ['Валовая маржа',finance.revenue>0n?new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1}).format(Number(finance.gross*1000n/finance.revenue)/1000):'—'],
    ['Дебиторская задолженность',moneyLabel(kopeks(finance.debts.receivable))],['Кредиторская задолженность',moneyLabel(kopeks(finance.debts.payable))],
    ['Просрочено',moneyLabel(kopeks(finance.debts.overdue))],
  );
  if(can(actor,'insurance')) rows.push(['Активные страховые случаи',extra.filter(x=>x.kind==='claims'&&['new','active'].includes(x.status)).reduce((total,r)=>total+r.total,0)]);
  if(can(actor,'legal')) rows.push(['Открытые юридические дела',extra.filter(x=>x.kind==='legal'&&['new','active'].includes(x.status)).reduce((total,r)=>total+r.total,0)]);
  return <>
    <PageTitle title={view==='dashboard'?'Панель управления':view==='finance'?'Финансовая сводка':'Аналитика'} caption={`${dateLabel(range.from)} — ${dateLabel(range.to)}`}
      actions={view==='finance'?<div className="tms-actions"><Link href="/crm/workspace/finance?tab=ledger">К реестру платежей</Link>
        <Link href={'/crm/workspace/finance/report?'+new URLSearchParams({period:range.choice,from:range.from,to:range.to,person:filters.person||'',party:filters.party||''})}>Скачать Excel</Link></div>:undefined}/>
    {val(params,'denied')==='1'&&<p role="alert" className="tms-feedback tms-alert">У вашей роли нет доступа к этому разделу.</p>}
    <form method="get" className="tms-filters">
      {view==='finance'&&<input type="hidden" name="tab" value="report"/>}
      <label>Период<select name="period" defaultValue={range.choice}><option value="day">Сегодня</option><option value="week">Неделя</option><option value="month">Месяц</option>
        <option value="quarter">Квартал</option><option value="year">Год</option><option value="custom">Произвольный</option></select></label>
      <label>С<input type="date" name="from" defaultValue={range.from}/></label><label>По<input type="date" name="to" defaultValue={range.to}/></label>
      {view!=='finance'&&<label>Город маршрута<input name="region" type="search" defaultValue={filters.region}/></label>}
      {people.length>0&&<label>Сотрудник<select name="person" defaultValue={filters.person||''}><option value="">Все</option>{people.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      {parties.length>0&&<label>Контрагент<select name="party" defaultValue={filters.party||''}><option value="">Все</option>{parties.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      {channels.length>0&&<label>Канал лидов<select name="channel" defaultValue={filters.channel||''}><option value="">Все</option>{channels.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      <button type="submit" className="button">Применить</button>
    </form>
    {rows.length>0&&<dl className="tms-metrics">{rows.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
    <div className="tms-columns">
      {oper&&<Bars title="Динамика перевозок" items={oper.series.map(row=>[row.bucket,row.value])}/>}
      {funnel&&<Bars title="Лиды по этапам" items={Object.entries(salesStages).map(([stage,label])=>[label,funnel.find(item=>item.stage===stage)?.value||0])}/>}
    </div>
    {report&&<section className="tms-panel"><h2>Исполнение перевозок</h2><dl className="tms-definitions">
      <div><dt>Всего заказов</dt><dd>{report.total}</dd></div><div><dt>В срок</dt><dd>{report.delivered?Math.round(report.on_time/report.delivered*100)+' %':'—'}</dd></div>
      <div><dt>Среднее время доставки</dt><dd>{report.days===null?'—':report.days+' дн.'}</dd></div><div><dt>Закрыто</dt><dd>{report.closed}</dd></div>
    </dl></section>}
    {finance&&<><Finance data={finance}/>{comparison&&<FinanceComparison data={finance} comparison={comparison} range={comparisonRange}/>}<Bars title="Проведённая выручка по месяцам, ₽"
      items={Object.entries(finance.ledger.filter(row=>row.category==='revenue'&&row.status==='paid').reduce<Record<string,number>>((result,row)=>{
        result[row.bucket]=(result[row.bucket]||0)+Number(kopeks(row.amount))/100; return result;
      },{}))}/></>}
    {can(actor,'marketing')&&<Marketing range={range} channel={filters.channel}/>}
    <section className="tms-panel"><div className="tms-panel-head"><h2>Сроки и уведомления</h2><Link href="/crm/workspace/notifications">Все уведомления</Link></div>
      {alerts.filter(alert=>!alert.seen).length?<ul className="tms-list">{alerts.filter(alert=>!alert.seen).slice(0,9).map(alert=><li key={alert.id}>
        <Link href={alert.path}>{alert.title}</Link><span>{dateLabel(alert.deadline)}</span></li>)}</ul>:<p>Непрочитанных уведомлений нет.</p>}
    </section>
  </>;
}
function Bars({title,items}:{title:string;items:[string,number][]}) {
  const max=Math.max(1,...items.map(([,value])=>value));
  return <section className="tms-panel"><h2>{title}</h2>
    {items.length===0?<p>За выбранный период записей нет.</p>:<ul className="tms-bars">{items.map(([label,value])=><li key={label}>
      <span>{label}</span><meter value={value} min={0} max={max} aria-label={label}/><strong>{value}</strong>
    </li>)}</ul>}
  </section>;
}
function Finance({data}:{data:Awaited<ReturnType<typeof financeReport>>}) {
  const pnl:[string,bigint][]=[['Выручка',data.revenue],['Себестоимость',data.cost],['Валовая прибыль',data.gross],['Коммерческие расходы',data.sales],
    ['Управленческие расходы',data.management],['ФОП',data.salary],['EBITDA',data.ebitda],['Амортизация',data.depreciation],['EBIT',data.ebit],
    ['Проценты',data.interest],['Штрафы компании',data.penalty],['EBT',data.ebt],['Налоги',data.tax],['Чистая прибыль',data.net]];
  const forecast=kopeks(data.cashForecast.inflow)-kopeks(data.cashForecast.outflow);
  return <div className="tms-columns"><section className="tms-panel"><h2>Управленческий P&amp;L</h2><p className="tms-muted">По проведённым записям финансового реестра.</p>
    <dl className="tms-definitions">{pnl.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{moneyLabel(value)}</dd></div>)}</dl></section>
    <section className="tms-panel"><h2>Движение денег и план</h2><dl className="tms-definitions">
      {[['Поступило',data.cashIn],['Выплачено',data.cashOut],['Чистый поток',data.cashIn-data.cashOut],
        ['Ожидаемые поступления',data.plannedIn],['Ожидаемые выплаты',data.plannedOut],['Открытый план выручки',data.plannedRevenue],['Открытый план себестоимости',data.plannedCost],
        ['Прогноз потока на 30 дней',forecast]].map(([name,value])=><div key={String(name)}><dt>{String(name)}</dt><dd>{moneyLabel(value as bigint)}</dd></div>)}
      {([['Возмещаемые расходы',data.orders.reimbursed],['Входной НДС',data.orders.vatIn],['Исходящий НДС',data.orders.vatOut],['Налоговая база по заказам',data.orders.taxBase]] as const)
        .map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value===null?'—':moneyLabel(kopeks(value))}</dd></div>)}
    </dl><p className="tms-muted">Прогноз отражает запланированные платежи. Остаток по счетам в расчёт не входит.</p></section></div>;
}
function FinanceComparison({data,comparison,range}:{data:Awaited<ReturnType<typeof financeReport>>;comparison:Awaited<ReturnType<typeof financeReport>>;range:ReturnType<typeof period>}) {
  const measures=[
    ['Выручка','revenue'],['Себестоимость','cost'],['Валовая прибыль','gross'],['Чистая прибыль','net'],
    ['Чистый денежный поток','cash'],
  ] as const;
  function amount(report:typeof data,key:typeof measures[number][1]) {
    return key==='cash'?report.cashIn-report.cashOut:report[key];
  }
  return <section className="tms-panel"><h2>Сравнение с предыдущим периодом</h2>
    <p className="tms-muted">{dateLabel(range.from)} — {dateLabel(range.to)}</p>
    <div className="crm-table-wrap"><table><thead><tr><th scope="col">Показатель</th><th scope="col">Текущий период</th><th scope="col">Предыдущий период</th><th scope="col">Изменение</th></tr></thead>
      <tbody>{measures.map(([label,key])=>{
        const current=amount(data,key),previous=amount(comparison,key);
        return <tr key={key}><th scope="row">{label}</th><td>{moneyLabel(current)}</td><td>{moneyLabel(previous)}</td><td>{moneyLabel(current-previous)}</td></tr>;
      })}</tbody></table></div></section>;
}
async function Marketing({range,channel}:{range:ReturnType<typeof period>;channel:string|null}) {
  const {queryPostgres}=await import('@/lib/postgres-store.mjs');
  const rows=(await queryPostgres<{title:string;leads:number;spend:string;gross:string}>(`
    SELECT COALESCE(ch.title,'Без канала') AS title,COALESCE(sum(NULLIF(r.data->>'leads','')::integer),0)::integer AS leads,
      COALESCE(sum(NULLIF(r.data->>'spend','')::numeric),0)::text AS spend,COALESCE(sum(NULLIF(r.data->>'gross','')::numeric),0)::text AS gross
    FROM fortrace_tms_records r LEFT JOIN fortrace_tms_records ch ON ch.id::text=r.data->>'channel_id'
    WHERE r.kind='campaigns' AND r.archived_at IS NULL AND COALESCE(r.day,r.created_at::date) BETWEEN $1 AND $2 AND ($3::text IS NULL OR r.data->>'channel_id'=$3)
    GROUP BY ch.title ORDER BY sum(NULLIF(r.data->>'spend','')::numeric) DESC NULLS LAST LIMIT 20
  `,[range.from,range.to,channel])).rows;
  return <section className="tms-panel"><h2>Каналы привлечения</h2>{rows.length?<ul className="tms-list">{rows.map(row=><li key={row.title}><span>{row.title}</span><span>{row.leads} лидов</span><span>{moneyLabel(kopeks(row.spend))}</span></li>)}</ul>:<p>В выбранном периоде кампаний нет.</p>}</section>;
}
