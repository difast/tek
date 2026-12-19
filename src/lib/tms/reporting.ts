import { queryPostgres } from '@/lib/postgres-store.mjs';
import { can, onlyOwn, type Principal } from './access';
import { modules } from './catalog';
import { moduleAccess, personKey } from './store';
import { date, kopeks } from './validation';

export function period(choice:string|undefined,start?:string,end?:string) {
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
  const current=new Date(today+'T00:00:00Z');
  const y=current.getUTCFullYear(),m=current.getUTCMonth(),d=current.getUTCDate();
  const iso=(value:Date)=>value.toISOString().slice(0,10);
  if(choice==='custom' && date.safeParse(start).success && date.safeParse(end).success && start!<=end!)
    return {choice,from:start!,to:end!};
  if(choice==='day') return {choice,from:today,to:today};
  if(choice==='week') return {choice,from:iso(new Date(Date.UTC(y,m,d-6))),to:today};
  if(choice==='quarter') return {choice,from:iso(new Date(Date.UTC(y,m-m%3,1))),to:today};
  if(choice==='year') return {choice,from:`${y}-01-01`,to:today};
  return {choice:'month',from:iso(new Date(Date.UTC(y,m,1))),to:today};
}
export function precedingPeriod(range:ReturnType<typeof period>) {
  const start=Date.parse(range.from),end=Date.parse(range.to);
  const day=86_400_000;
  return {choice:'custom',from:new Date(start-(end-start+day)).toISOString().slice(0,10),to:new Date(start-day).toISOString().slice(0,10)};
}

export type ReportFilters={person:string|null;party:string|null;channel:string|null;region?:string};
export async function operationsReport(actor:Principal,range:ReturnType<typeof period>,filter:ReportFilters) {
  const owner=onlyOwn(actor,'orders')?actor.id:filter.person;
  const report=(await queryPostgres<{total:number;active:number;delivered:number;on_time:number;problem:number;closed:number;days:number|null}>(`
    SELECT count(*)::integer total,
      count(*) FILTER (WHERE status IN ('confirmed','arrived','loading','transit','unloading'))::integer active,
      count(*) FILTER (WHERE data->>'delivered_on'<>'' AND data->>'delivered_on' IS NOT NULL)::integer delivered,
      count(*) FILTER (WHERE NULLIF(data->>'delivered_on','')::date<=deadline)::integer on_time,
      count(*) FILTER (WHERE status='problem')::integer problem,
      count(*) FILTER (WHERE status='closed')::integer closed,
      round(avg(NULLIF(data->>'delivered_on','')::date-day),1)::float days
    FROM fortrace_tms_records
    WHERE kind='orders' AND archived_at IS NULL AND COALESCE(day,created_at::date) BETWEEN $1 AND $2
      AND ($3::uuid IS NULL OR responsible_id=$3) AND ($4::uuid IS NULL OR party_id=$4 OR data->>'carrier_id'=$4::text)
      AND ($5='' OR strpos(lower(concat_ws(' ',data->>'origin',data->>'destination')),lower($5))>0)
  `,[range.from,range.to,owner,filter.party,filter.region||''])).rows[0];
  const series=(await queryPostgres<{bucket:string;value:number}>(`
    SELECT to_char(date_trunc(CASE WHEN $2::date-$1::date>45 THEN 'month' ELSE 'day' END,COALESCE(day,created_at::date)), 'DD.MM.YYYY') AS bucket,count(*)::integer AS value
    FROM fortrace_tms_records WHERE kind='orders' AND archived_at IS NULL AND COALESCE(day,created_at::date) BETWEEN $1 AND $2
    AND ($3::uuid IS NULL OR responsible_id=$3) AND ($4::uuid IS NULL OR party_id=$4 OR data->>'carrier_id'=$4::text)
      AND ($5='' OR strpos(lower(concat_ws(' ',data->>'origin',data->>'destination')),lower($5))>0)
    GROUP BY date_trunc(CASE WHEN $2::date-$1::date>45 THEN 'month' ELSE 'day' END, COALESCE(day,created_at::date))
    ORDER BY date_trunc(CASE WHEN $2::date-$1::date>45 THEN 'month' ELSE 'day' END, COALESCE(day,created_at::date))
  `,[range.from,range.to,owner,filter.party,filter.region||''])).rows;
  return {report,series};
}
export async function salesReport(actor:Principal,range:ReturnType<typeof period>,filter:ReportFilters) {
  return (await queryPostgres<{stage:string;value:number}>(`
    SELECT COALESCE(s.stage,'new') AS stage,count(*)::integer AS value
    FROM fortrace_leads l LEFT JOIN fortrace_tms_sales s ON s.lead_id=l.id
    LEFT JOIN fortrace_tms_records p ON p.id=s.party_id
    WHERE l.payload->>'kind'<>'carrier' AND to_timestamp(l.created/1000.0)::date BETWEEN $1 AND $2
    AND ($3::uuid IS NULL OR s.responsible_id=$3) AND ($4::uuid IS NULL OR s.party_id=$4)
    AND ($5::uuid IS NULL OR p.data->>'channel_id'=$5::text)
    AND ($6='' OR strpos(lower(concat_ws(' ',l.payload->'values'->>'origin',l.payload->'values'->>'destination')),lower($6))>0)
    GROUP BY COALESCE(s.stage,'new')
  `,[range.from,range.to,onlyOwn(actor,'sales')?actor.id:filter.person,filter.party,filter.channel,filter.region||''])).rows;
}
export async function financeReport(range:ReturnType<typeof period>,filter:ReportFilters) {
  const ledger=(await queryPostgres<{status:string;category:string;direction:string;amount:string;bucket:string}>(`
    SELECT status,data->>'category' AS category,data->>'direction' AS direction,
      SUM((data->>'amount')::numeric)::text AS amount,
      to_char(date_trunc('month',COALESCE(NULLIF(data->>'paid_on','')::date,day,deadline,created_at::date)),'YYYY-MM') AS bucket
    FROM fortrace_tms_records WHERE kind='ledger' AND archived_at IS NULL AND status<>'cancelled'
      AND COALESCE(NULLIF(data->>'paid_on','')::date,day,deadline,created_at::date) BETWEEN $1 AND $2
      AND ($3::uuid IS NULL OR responsible_id=$3) AND ($4::uuid IS NULL OR party_id=$4)
    GROUP BY status,data->>'category',data->>'direction',date_trunc('month',COALESCE(NULLIF(data->>'paid_on','')::date,day,deadline,created_at::date))
    ORDER BY bucket
  `,[range.from,range.to,filter.person,filter.party])).rows;
  const [orders]=(await queryPostgres<{turnover:string|null;fee:string|null;reimbursed:string|null;vatOut:string|null;vatIn:string|null;taxBase:string|null}>(`
    SELECT sum(NULLIF(data->>'turnover','')::numeric)::text AS turnover,sum(NULLIF(data->>'fee','')::numeric)::text AS fee,
      sum(NULLIF(data->>'reimbursed','')::numeric)::text AS reimbursed,sum(NULLIF(data->>'vat_out','')::numeric)::text AS "vatOut",
      sum(NULLIF(data->>'vat_in','')::numeric)::text AS "vatIn",sum(NULLIF(data->>'tax_base','')::numeric)::text AS "taxBase"
    FROM fortrace_tms_records WHERE kind='orders' AND archived_at IS NULL AND status<>'cancelled'
      AND COALESCE(day,created_at::date) BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR responsible_id=$3)
      AND ($4::uuid IS NULL OR party_id=$4)
  `,[range.from,range.to,filter.person,filter.party])).rows;
  const [debts]=(await queryPostgres<{receivable:string;payable:string;overdue:string}>(`
    SELECT COALESCE(sum((data->>'amount')::numeric) FILTER (WHERE data->>'category'='receipt'),0)::text AS receivable,
      COALESCE(sum((data->>'amount')::numeric) FILTER (WHERE data->>'category'='payable'),0)::text AS payable,
      COALESCE(sum((data->>'amount')::numeric) FILTER (WHERE data->>'category' IN ('receipt','payable') AND deadline<$1),0)::text AS overdue
    FROM fortrace_tms_records WHERE kind='ledger' AND archived_at IS NULL AND status IN ('plan','approved')
    AND COALESCE(day,created_at::date)<=$1 AND ($2::uuid IS NULL OR responsible_id=$2) AND ($3::uuid IS NULL OR party_id=$3)
  `,[range.to,filter.person,filter.party])).rows;
  const [cashForecast]= (await queryPostgres<{inflow:string;outflow:string}>(`
    SELECT COALESCE(sum((data->>'amount')::numeric) FILTER (WHERE data->>'direction'='in'),0)::text inflow,
      COALESCE(sum((data->>'amount')::numeric) FILTER (WHERE data->>'direction'='out'),0)::text outflow
    FROM fortrace_tms_records WHERE kind='ledger' AND archived_at IS NULL AND status IN ('plan','approved')
      AND deadline BETWEEN $1::date AND $1::date+30 AND ($2::uuid IS NULL OR responsible_id=$2) AND ($3::uuid IS NULL OR party_id=$3)
  `,[range.to,filter.person,filter.party])).rows;
  const aggregate=(categories:string[],actual=true)=>ledger.filter(x=>categories.includes(x.category) && (actual?x.status==='paid':x.status!=='paid'))
    .reduce((total,row)=>total+kopeks(row.amount),0n);
  const revenue=aggregate(['revenue']),cost=aggregate(['cost','insurance']),gross=revenue-cost;
  const sales=aggregate(['sales']),management=aggregate(['management']),salary=aggregate(['salary']);
  const ebitda=gross-sales-management-salary;
  const depreciation=aggregate(['depreciation']),interest=aggregate(['interest']),tax=aggregate(['tax']),penalty=aggregate(['penalty']);
  const ebit=ebitda-depreciation,ebt=ebit-interest-penalty;
  const net=ebt-tax;
  const cash=(direction:string,actual:boolean)=>ledger.filter(x=>x.direction===direction&&(actual?x.status==='paid':x.status!=='paid')).reduce((a,row)=>a+kopeks(row.amount),0n);
  return {ledger,orders,debts,cashForecast,revenue,cost,gross,sales,management,salary,ebitda,depreciation,interest,penalty,tax,ebit,ebt,net,
    plannedRevenue:aggregate(['revenue'],false),plannedCost:aggregate(['cost','insurance'],false),cashIn:cash('in',true),cashOut:cash('out',true),
    plannedIn:cash('in',false),plannedOut:cash('out',false)};
}
export async function extrasReport(range:ReturnType<typeof period>,kinds:string[]) {
  return (await queryPostgres<{kind:string;status:string;total:number}>(`
    SELECT kind,status,count(*)::integer AS total FROM fortrace_tms_records WHERE kind=ANY($3) AND archived_at IS NULL
    AND COALESCE(day,created_at::date) BETWEEN $1 AND $2 GROUP BY kind,status
  `,[range.from,range.to,kinds])).rows;
}
type Notice={id:string;kind:string;title:string;severity:string;deadline:string|null;path:string;seen?:boolean};
export async function notices(actor:Principal):Promise<Notice[]> {
  const kinds=['events','orders','reviews','incidents','drivers','vehicles','policies','claims','ledger','documents','legal','campaigns','tasks']
    .filter(kind=>moduleAccess(actor,kind));
  const restricted=kinds.filter(kind=>onlyOwn(actor,modules[kind].access));
  const rows=(await queryPostgres<{id:string;kind:string;title:string;deadline:string|null;status:string;severity:string;reason:string}>(`
    SELECT id,kind,title,deadline::text,status,COALESCE(data->>'severity',data->>'priority','normal') AS severity,
      CASE WHEN kind='campaigns' THEN 'Превышен бюджет'
        WHEN kind='incidents' THEN 'Критический инцидент'
        WHEN deadline<current_date THEN 'Срок истёк' ELSE 'Приближается срок' END AS reason
    FROM fortrace_tms_records WHERE kind=ANY($1) AND archived_at IS NULL
      AND status NOT IN ('closed','cancelled','done','paid','signed','obsolete')
      AND (NOT(kind=ANY($2)) OR responsible_id=$3::uuid)
      AND (deadline<=current_date+7 OR (kind='incidents' AND data->>'severity'='critical')
        OR (kind='campaigns' AND NULLIF(data->>'spend','')::numeric>NULLIF(data->>'budget','')::numeric))
    ORDER BY deadline NULLS LAST,number DESC LIMIT 100
  `,[kinds,restricted,actor.id])).rows;
  const items:Notice[]=rows.map(row=>({id:row.kind+':'+row.id+':'+(row.deadline??'alert'),kind:row.kind,
    title:row.reason+' · '+row.title,deadline:row.deadline,severity:row.severity,path:`/crm/workspace/${row.kind}/${row.id}`}));
  if(can(actor,'sales')){
    const leads=(await queryPostgres<{id:string}>(`
      SELECT l.id FROM fortrace_leads l LEFT JOIN fortrace_tms_sales s ON s.lead_id=l.id
      WHERE l.status='new' AND l.created> (extract(epoch FROM now()-interval '7 days')*1000)::bigint
      AND ($1::uuid IS NULL OR s.responsible_id=$1) ORDER BY l.created DESC LIMIT 30
    `,[onlyOwn(actor,'sales')?actor.id:null])).rows;
    items.unshift(...leads.map(row=>({id:'lead:'+row.id,kind:'sales',title:'Новая заявка',severity:'normal',deadline:null,path:'/crm/'+row.id})));
  }
  const muted=new Set(await noticePreferences(actor));
  const visible=items.filter(item=>item.severity==='critical'||!muted.has(item.kind));
  const seen=new Set((await queryPostgres<{notice:string}>('SELECT notice FROM fortrace_tms_read_notice WHERE principal=$1 AND notice=ANY($2)',[personKey(actor),visible.map(i=>i.id)])).rows.map(row=>row.notice));
  return visible.map(item=>({...item,seen:seen.has(item.id)}));
}

export async function noticePreferences(actor:Principal) {
  const [row]=(await queryPostgres<{muted:string[]}>('SELECT muted FROM fortrace_tms_notice_preferences WHERE principal=$1',[personKey(actor)])).rows;
  return row?.muted??[];
}
