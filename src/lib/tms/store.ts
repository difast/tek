import { randomUUID } from 'node:crypto';
import { postgresTransaction, queryPostgres, type PostgresExecutor } from '@/lib/postgres-store.mjs';
import { can, onlyOwn, mayWrite, sensitiveFinance, sensitivePartyFinance, type Principal } from './access';
import { carrierChecks, customerChecks, modules, salesStages } from './catalog';
import { kopeks, parseStage, type RecordInput } from './validation';

export type Entry={id:string;number:string;kind:string;title:string;status:string;data:Record<string,string>;day:string|null;deadline:string|null;order_id:string|null;party_id:string|null;lead_id:string|null;responsible_id:string|null;revision:number;archived_at:Date|null;created_at:Date;updated_at:Date;party_title?:string;order_number?:string;responsible_name?:string};
type Option={id:string;label:string};
type Audit={id:string;actor:string;event:string;occurred_at:Date;previous:unknown;current:unknown};
const dates=`r.day::text,r.deadline::text`;
const joins=`LEFT JOIN fortrace_tms_records p ON p.id=r.party_id LEFT JOIN fortrace_tms_records o ON o.id=r.order_id
  LEFT JOIN fortrace_tms_people staff ON staff.id=r.responsible_id`;
const projection=`r.*, ${dates}, p.title AS party_title, o.number AS order_number, staff.name AS responsible_name`;

export function moduleAccess(person:Principal,kind:string) {
  return Object.hasOwn(modules,kind) && (can(person,modules[kind].access) || (kind==='parties' && can(person,'logistics')));
}
function scope(person:Principal,kind:string) {
  if(!moduleAccess(person,kind)) throw new Error('forbidden');
  return onlyOwn(person,modules[kind].access)?person.id:null;
}
function redact(person:Principal,entry:Entry) {
  if(entry.kind==='orders'&&!can(person,'finance')){
    entry.data=Object.fromEntries(Object.entries(entry.data).filter(([key])=>!sensitiveFinance.includes(key)));
  }
  if(entry.kind==='parties'&&!can(person,'finance')) {
    entry.data=Object.fromEntries(Object.entries(entry.data).filter(([key])=>!sensitivePartyFinance.includes(key)));
  }
  return entry;
}
export async function listEntries(person:Principal,kind:string,filters:{q?:string;status?:string;category?:string;order?:string;party?:string;archived?:boolean;offset?:number;limit?:number;sort?:string;from?:string;to?:string;byDeadline?:boolean}={}) {
  const owner=scope(person,kind);
  const sorting=filters.sort==='old'?'r.number ASC':filters.sort==='due'?'r.deadline NULLS LAST,r.number DESC':'r.number DESC';
  const filterDate=filters.byDeadline?'r.deadline':'COALESCE(r.day,r.created_at::date)';
  const query=await queryPostgres<Entry>(`
    SELECT ${projection} FROM fortrace_tms_records r ${joins}
    WHERE r.kind=$1 AND ($2::uuid IS NULL OR r.responsible_id=$2)
    AND (CASE WHEN $3::boolean THEN r.archived_at IS NOT NULL ELSE r.archived_at IS NULL END)
    AND ($4='' OR strpos(lower(concat_ws(' ',r.title,r.number::text,p.title,r.data->>'origin',r.data->>'destination',r.data->>'inn',r.data->>'plate')),lower($4))>0)
    AND ($5='' OR r.status=$5)
    AND ($6='' OR COALESCE(r.data->>'category',r.data->>'role',r.data->>'type',r.data->>'event_type')=$6)
    AND ($7::uuid IS NULL OR r.order_id=$7)
    AND ($8::uuid IS NULL OR r.party_id=$8 OR r.data->>'carrier_id'=$8::text)
    AND ($11::date IS NULL OR ${filterDate}>=$11)
    AND ($12::date IS NULL OR ${filterDate}<=$12)
    ORDER BY ${sorting} LIMIT $9 OFFSET $10
  `,[kind,owner,filters.archived===true,filters.q||'',filters.status||'',filters.category||'',filters.order||null,filters.party||null,filters.limit??31,filters.offset??0,filters.from||null,filters.to||null]);
  return query.rows.map(row=>redact(person,row));
}
export async function entryById(person:Principal,kind:string,id:string) {
  const owner=scope(person,kind);
  const [row]=(await queryPostgres<Entry>(`
    SELECT ${projection} FROM fortrace_tms_records r ${joins}
    WHERE r.id=$1 AND r.kind=$2 AND ($3::uuid IS NULL OR r.responsible_id=$3)
  `,[id,kind,owner])).rows;
  return row?redact(person,row):null;
}
export async function options(person:Principal,kind:string,partyRoles?:string[],selected?:string) {
  if(kind==='staff') return (await queryPostgres<Option>("SELECT id,name AS label FROM fortrace_tms_people WHERE NOT disabled OR id=$1 ORDER BY name LIMIT 200",[selected||null])).rows;
  if(!moduleAccess(person,kind) && !(['parties','channels','policies','drivers','vehicles','orders'].includes(kind) && (can(person,'orders')||can(person,'documents')||can(person,'security')||can(person,'marketing')||can(person,'finance')||can(person,'legal')||can(person,'tasks')||can(person,'insurance')))) return [];
  const constraint=kind==='orders' && onlyOwn(person,'orders')?person.id:null;
  return (await queryPostgres<Option>(`
    SELECT id, concat(CASE WHEN kind='orders' THEN '#'||number||' · ' ELSE '' END,title,CASE WHEN archived_at IS NOT NULL THEN ' · архив' ELSE '' END) AS label
    FROM fortrace_tms_records WHERE kind=$1 AND (archived_at IS NULL OR id=$3)
    AND ($2::text[] IS NULL OR data->>'role'=ANY($2))
    AND ($4::uuid IS NULL OR responsible_id=$4)
    ORDER BY CASE WHEN id=$3 THEN 0 ELSE 1 END,title LIMIT 300
  `,[kind,partyRoles??null,selected||null,constraint])).rows;
}
async function audit(connection:PostgresExecutor,person:Principal,kind:string,id:string,event:string,previous:unknown,current:unknown) {
  await connection.query('INSERT INTO fortrace_tms_audit(actor,kind,entity_id,event,previous,current) VALUES ($1,$2,$3,$4,$5,$6)',
    [person.email,kind,id,event,JSON.stringify(previous),JSON.stringify(current)]);
}
export async function history(person:Principal,kind:string,id:string) {
  if(kind==='sales') await ensureLeadAccess(person,id);
  else if(!await entryById(person,kind,id)) return [];
  const rows=(await queryPostgres<Audit>('SELECT id,actor,event,occurred_at,previous,current FROM fortrace_tms_audit WHERE kind=$1 AND entity_id=$2 ORDER BY id DESC LIMIT 80',[kind,id])).rows;
  if(!can(person,'finance') && ['parties','orders'].includes(kind)) {
    for(const row of rows) {
      for(const side of ['previous','current'] as const) {
        const value=row[side] as Entry|null;
        if(value?.data) row[side]=redact(person,value);
      }
    }
  }
  return rows;
}
async function linked(connection:PostgresExecutor,id:string|null|undefined,kind:string,role?:string[]) {
  if(!id) return null;
  const row=(await connection.query<Entry>('SELECT *, day::text, deadline::text FROM fortrace_tms_records WHERE id=$1 AND kind=$2 AND archived_at IS NULL FOR SHARE',[id,kind])).rows[0];
  if(!row || role&&!role.includes(row.data.role)) throw new Error('link');
  return row;
}
function requireDate(value:string|null) {if(!value) throw new Error('dates'); return value;}
const taskByStatus:Record<string,string>={
  assigned:'Проверить допуск перевозчика и участников рейса',confirmed:'Подтвердить подачу машины',
  delivered:'Запросить подписанные документы по перевозке',documents:'Проверить комплект документов',
  payment:'Сверить согласованные сроки оплаты',problem:'Разобрать отклонение по перевозке',
};
const shipStatuses=['confirmed','arrived','loading','transit','unloading','delivered','documents','payment','closed'];
export async function saveEntry(person:Principal,kind:string,id:string|null,revision:number,input:RecordInput) {
  if(!mayWrite(person,kind)) throw new Error('forbidden');
  const owner=scope(person,kind);
  const spec=modules[kind];
  return postgresTransaction(async connection=>{
    const prior=id?(await connection.query<Entry>('SELECT *,day::text,deadline::text FROM fortrace_tms_records WHERE id=$1 AND kind=$2 FOR UPDATE',[id,kind])).rows[0]:null;
    if(id&&(!prior||prior.archived_at||owner&&prior.responsible_id!==owner)) throw new Error('missing');
    if(prior&&prior.revision!==revision) throw new Error('conflict');
    const responsible=owner || input.responsibleId;
    if(responsible && !(await connection.query('SELECT 1 FROM fortrace_tms_people WHERE id=$1 AND NOT disabled',[responsible])).rowCount)
      throw new Error('link');
    const recordId=id||randomUUID();
    const order=await linked(connection,input.orderId,'orders');
    if(order && onlyOwn(person,'orders') && order.responsible_id!==person.id) throw new Error('forbidden');
    const role=kind==='orders'?['customer','both']:kind==='reviews'?(input.data.subject==='carrier'?['carrier','both']:['customer','both']):
      ['drivers','vehicles'].includes(kind)?['carrier','both']:undefined;
    const party=await linked(connection,input.partyId,'parties',role);
    if(['orders','reviews','drivers','vehicles'].includes(kind)&&!party) throw new Error('party');
    if(['events','claims'].includes(kind)&&!order) throw new Error('order');
    for(const field of spec.fields) {
      if(field.type==='reference' && !['carrier_id','backup_carrier_id','driver_id','vehicle_id','policy_id'].includes(field.key))
        await linked(connection,input.data[field.key],field.target!);
      if(field.type==='contact' && input.data[field.key] && !(await connection.query('SELECT 1 FROM fortrace_tms_people WHERE id=$1 AND NOT disabled',[input.data[field.key]])).rowCount)
        throw new Error('link');
    }
    if(kind==='reviews'&&['approved','restricted'].includes(input.status)) {
      requireDate(input.day);
      requireDate(input.deadline);
      const expected=input.data.subject==='carrier'?carrierChecks:customerChecks;
      if(expected.some(([key])=>!input.data.checks.split(',').includes(key)) || !input.data.source) throw new Error('checklist');
    }
    if(kind==='exceptions') {
      if(!order||!party) throw new Error('link');
      if(input.status==='approved') {
        if(!can(person,'staff')) throw new Error('forbidden');
        requireDate(input.day);
        requireDate(input.deadline);
      }
    }
    if(kind==='events' && (input.data.latitude||input.data.longitude)) {
      const coordinate=(key:string,max:number)=>/^-?\d{1,3}(?:[.,]\d{1,7})?$/.test(input.data[key]||'')&&Math.abs(Number(input.data[key].replace(',','.')))<=max;
      if(!coordinate('latitude',90)||!coordinate('longitude',180)) throw new Error('coordinates');
    }
    if(kind==='policies'&&input.status==='approved') {
      requireDate(input.day);
      requireDate(input.deadline);
      if(!input.data.categories || !input.data.territory || kopeks(input.data.limit)<=0n || !input.data.file) throw new Error('policy');
    }
    if(kind==='claims') {
      await linked(connection,input.data.policy_id,'policies');
      if(kopeks(input.data.paid)>kopeks(input.data.approved) || kopeks(input.data.approved)>kopeks(input.data.claimed)) throw new Error('amount');
    }
    if(kind==='documents'&&input.data.template==='yes' && !input.data.version) throw new Error('version');
    if(kind==='documents'&&input.status==='signed'&&!input.data.url&&!input.data.download&&
      !(id&&(await connection.query('SELECT 1 FROM fortrace_tms_files WHERE record_id=$1 LIMIT 1',[id])).rowCount)) throw new Error('signedFile');
    if(kind==='ledger' && input.status==='paid' && !input.data.paid_on) throw new Error('paidDate');
    if(kind==='parties'&&!can(person,'finance')) {
      for(const key of sensitivePartyFinance) {
        if(input.data[key]) throw new Error('forbidden');
        if(prior?.data[key]) input.data[key]=prior.data[key];
      }
    }
    if(kind==='orders') {
      if(input.leadId) {
        const source=(await connection.query<{kind:string;responsible_id:string|null}>(`
          SELECT l.payload->>'kind' AS kind,s.responsible_id FROM fortrace_leads l
          LEFT JOIN fortrace_tms_sales s ON s.lead_id=l.id WHERE l.id=$1
        `,[input.leadId])).rows[0];
        if(!source || source.kind==='carrier' || (owner && source.responsible_id!==owner) || prior?.lead_id&&prior.lead_id!==input.leadId)
          throw new Error('link');
      }
      if(!can(person,'finance')) {
        for(const key of sensitiveFinance) {
          if(key==='model') { input.data.model=prior?.data.model||'service'; continue; }
          if(input.data[key]) throw new Error('forbidden');
          if(prior?.data[key]) input.data[key]=prior.data[key];
        }
      }
      await validateOrder(connection,recordId,input,party!);
    }
    const params=[recordId,kind,input.title,input.status,JSON.stringify(input.data),input.day,input.deadline,input.orderId,input.partyId,input.leadId,responsible];
    const row=(await connection.query<Entry>(prior?`
      UPDATE fortrace_tms_records SET title=$3,status=$4,data=$5,day=$6,deadline=$7,order_id=$8,party_id=$9,lead_id=$10,
      responsible_id=$11,revision=revision+1,updated_at=now()
      WHERE id=$1 AND kind=$2 RETURNING *
    `:`
      INSERT INTO fortrace_tms_records (id,kind,title,status,data,day,deadline,order_id,party_id,lead_id,responsible_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *
    `,params)).rows[0];
    await audit(connection,person,kind,recordId,prior?'updated':'created',prior,row);
    if(kind==='orders'&&prior?.status!==input.status&&taskByStatus[input.status]) {
      const trigger=recordId+':'+input.status;
      const taskId=randomUUID();
      const data={category:'task',priority:input.status==='problem'?'high':'normal',trigger};
      const created=await connection.query(`
        INSERT INTO fortrace_tms_records (id,kind,title,status,data,deadline,order_id,party_id,responsible_id)
        VALUES ($1,'tasks',$2,'new',$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING
      `,[taskId,taskByStatus[input.status],JSON.stringify(data),input.status==='problem'?null:input.deadline,recordId,input.partyId,responsible]);
      if(created.rowCount) await audit(connection,person,'tasks',taskId,'automation',null,{order_id:recordId,trigger});
    }
    if(kind==='orders'&&input.leadId&&!prior) {
      const stage=(await connection.query('SELECT * FROM fortrace_tms_sales WHERE lead_id=$1 FOR UPDATE',[input.leadId])).rows[0]??null;
      const updated=(await connection.query(`
        INSERT INTO fortrace_tms_sales (lead_id,stage,party_id,responsible_id) VALUES ($1,'order',$2,$3)
        ON CONFLICT(lead_id) DO UPDATE SET stage='order',party_id=EXCLUDED.party_id,revision=fortrace_tms_sales.revision+1,updated_at=now()
        RETURNING *
      `,[input.leadId,input.partyId,responsible])).rows[0];
      await audit(connection,person,'sales',input.leadId,'order-created',stage,updated);
    }
    return recordId;
  });
}

async function validateOrder(connection:PostgresExecutor,id:string,input:RecordInput,customer:Entry) {
  const carrier=await linked(connection,input.data.carrier_id,'parties',['carrier','both']);
  await linked(connection,input.data.backup_carrier_id,'parties',['carrier','both']);
  const driver=await linked(connection,input.data.driver_id,'drivers');
  const vehicle=await linked(connection,input.data.vehicle_id,'vehicles');
  if((driver||vehicle)&&!carrier || (driver&&driver.party_id!==carrier?.id) || (vehicle&&vehicle.party_id!==carrier?.id))
    throw new Error('participants');
  const policy=await linked(connection,input.data.policy_id,'policies');
  if(!shipStatuses.includes(input.status)) return;
  if(!carrier||!driver||!vehicle || [carrier,customer,driver,vehicle].some(row=>row.status!=='active')) throw new Error('participants');
  const departure=requireDate(input.day);
  const delivery=requireDate(input.deadline);
  if((driver.deadline&&driver.deadline<delivery)||(vehicle.deadline&&vehicle.deadline<delivery)) throw new Error('participantExpiry');
  const settings=(await connection.query<{data:Record<string,string>}>(`
    SELECT data FROM fortrace_tms_records WHERE kind='settings' AND status='active' AND archived_at IS NULL
    AND (day IS NULL OR day<=$1::date) AND (deadline IS NULL OR deadline>=$1::date)
    AND data->>'category' IN ('credit','margin','cargo') ORDER BY COALESCE(day,created_at::date) DESC,number DESC
  `,[departure])).rows;
  if(settings.some(rule=>rule.data.category==='cargo'&&rule.data.rule==='prohibited'&&rule.data.value?.trim().toLowerCase()===input.data.category?.trim().toLowerCase()))
    throw new Error('prohibitedCargo');
  const margin=settings.find(rule=>rule.data.category==='margin'&&rule.data.threshold);
  const revenue=kopeks(input.data.own_revenue);
  if(margin&&(!input.data.own_cost || revenue<=0n || Number((revenue-kopeks(input.data.own_cost))*10000n/revenue)/100<Number(margin.data.threshold)))
    throw new Error('margin');
  const fallbackCredit=settings.find(rule=>rule.data.category==='credit'&&rule.data.threshold)?.data.threshold;
  const credit=kopeks(customer.data.credit_limit||fallbackCredit);
  if(credit>0n){
    const [debt]=(await connection.query<{amount:string}>(`
      SELECT COALESCE(sum(NULLIF(data->>'amount','')::numeric),0)::text amount FROM fortrace_tms_records
      WHERE kind='ledger' AND party_id=$1 AND (order_id IS NULL OR order_id<>$2) AND archived_at IS NULL
      AND status IN ('plan','approved') AND data->>'category'='receipt'
    `,[customer.id,id])).rows;
    if(!input.data.turnover||kopeks(debt.amount)+kopeks(input.data.turnover)>credit) throw new Error('credit');
  }
  if(input.status==='closed'||input.status==='delivered'||input.status==='payment'||input.status==='documents') requireDate(input.data.delivered_on||null);
  for(const [party,subject] of [[customer,'customer'],[carrier,'carrier']] as const){
    const review=(await connection.query<Entry>(`
      SELECT *,deadline::text,day::text FROM fortrace_tms_records WHERE kind='reviews' AND party_id=$1
      AND archived_at IS NULL AND data->>'subject'=$2 AND (order_id IS NULL OR order_id=$3)
      ORDER BY updated_at DESC,number DESC LIMIT 1 FOR SHARE
    `,[party.id,subject,id])).rows[0];
    if(!review || !review.day || review.day>departure || !review.deadline || review.deadline<delivery)
      throw new Error('review');
    if(review.status==='restricted') {
      const allowed=await connection.query(`
        SELECT 1 FROM fortrace_tms_records WHERE kind='exceptions' AND status='approved' AND archived_at IS NULL
        AND party_id=$1 AND order_id=$2 AND data->>'subject'=$3 AND day<=$4::date AND deadline>=$5::date LIMIT 1
      `,[party.id,id,subject,departure,delivery]);
      if(!allowed.rowCount) throw new Error('review');
    } else if(review.status!=='approved') throw new Error('review');
  }
  if((await connection.query(`
    SELECT 1 FROM fortrace_tms_records WHERE kind='incidents' AND archived_at IS NULL AND status IN ('new','active')
    AND data->>'severity'='critical' AND (order_id=$1 OR party_id IN ($2,$3)) LIMIT 1
  `,[id,customer.id,carrier.id])).rowCount) throw new Error('incident');
  const value=kopeks(input.data.cargo_value);
  if(!policy||policy.status!=='approved'||!policy.day||policy.day>departure||!policy.deadline||policy.deadline<delivery||
    !input.data.category||!policy.data.categories?.split(',').map(item=>item.trim().toLowerCase()).includes(input.data.category.trim().toLowerCase())||
    input.data.coverage_checked!=='yes'||value<=0n||value>kopeks(policy.data.limit)||
    policy.order_id && policy.order_id!==id || policy.data.type==='carrier' && policy.party_id!==carrier.id)
    throw new Error('coverage');
  if(kopeks(policy.data.total_limit)>0n){
    const used=(await connection.query<{paid:string}>(`
      SELECT COALESCE(SUM(NULLIF(data->>'paid','')::numeric),0)::text AS paid
      FROM fortrace_tms_records WHERE kind='claims' AND archived_at IS NULL AND data->>'policy_id'=$1
    `,[policy.id])).rows[0].paid;
    if(value>kopeks(policy.data.total_limit)-kopeks(used)) throw new Error('coverage');
  }
  if(input.status==='closed') {
    const required=(await connection.query<{type:string}>(`
      SELECT DISTINCT data->>'type' AS type FROM fortrace_tms_records WHERE kind='documents' AND archived_at IS NULL
      AND status IN ('active','signed') AND data->>'template'='yes' AND data->>'model'=$1
    `,[input.data.model])).rows;
    const delivered=(await connection.query<{type:string}>(`
      SELECT DISTINCT data->>'type' AS type FROM fortrace_tms_records WHERE kind='documents' AND archived_at IS NULL
      AND status='signed' AND order_id=$1 AND data->>'template'='no'
    `,[id])).rows;
    if(required.some(document=>!delivered.some(item=>item.type===document.type))) throw new Error('documents');
  }
}
export async function archiveEntry(person:Principal,kind:string,id:string,revision:number,restore:boolean) {
  if(!mayWrite(person,kind)) throw new Error('forbidden');
  const owner=scope(person,kind);
  await postgresTransaction(async connection=>{
    const prior=(await connection.query<Entry>('SELECT * FROM fortrace_tms_records WHERE id=$1 AND kind=$2 FOR UPDATE',[id,kind])).rows[0];
    if(!prior||owner&&prior.responsible_id!==owner) throw new Error('missing');
    if(prior.revision!==revision||Boolean(prior.archived_at)!==restore) throw new Error('conflict');
    const next=(await connection.query('UPDATE fortrace_tms_records SET archived_at=CASE WHEN $2 THEN NULL ELSE now() END,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *',[id,restore])).rows[0];
    await audit(connection,person,kind,id,restore?'restored':'archived',prior,next);
  });
}

type Sale={id:string;payload:{kind:string;receivedAt:string;values:Record<string,string>;attribution?:Record<string,string>};status:string;stage:string;party_id:string|null;responsible_id:string|null;next_contact:string|null;reason:string|null;revision:number;party_title:string|null};
const saleProjection=`SELECT l.id,l.payload,l.status,COALESCE(s.stage,'new') AS stage,s.party_id,s.responsible_id,s.next_contact::text,
  s.reason,COALESCE(s.revision,0) AS revision,p.title AS party_title
  FROM fortrace_leads l LEFT JOIN fortrace_tms_sales s ON s.lead_id=l.id LEFT JOIN fortrace_tms_records p ON p.id=s.party_id`;
export async function listSales(person:Principal,filters:{stage:string;q:string;offset:number;limit:number}) {
  if(!can(person,'sales')) throw new Error('forbidden');
  return (await queryPostgres<Sale>(`
    ${saleProjection} WHERE l.payload->>'kind'<>'carrier' AND ($1::uuid IS NULL OR s.responsible_id=$1)
    AND ($2='' OR COALESCE(s.stage,'new')=$2)
    AND ($3='' OR strpos(lower(concat_ws(' ',l.id::text,p.title,l.payload->'values'->>'company',
    l.payload->'values'->>'phone',l.payload->'values'->>'origin',l.payload->'values'->>'destination')),lower($3))>0)
    ORDER BY l.created DESC,l.id DESC LIMIT $4 OFFSET $5
  `,[onlyOwn(person,'sales')?person.id:null,filters.stage,filters.q,filters.limit,filters.offset])).rows;
}
export async function ensureLeadAccess(person:Principal,id:string) {
  if(!can(person,'sales')) throw new Error('forbidden');
  return Boolean((await queryPostgres('SELECT 1 FROM fortrace_leads l LEFT JOIN fortrace_tms_sales s ON s.lead_id=l.id WHERE l.id=$1 AND ($2::uuid IS NULL OR s.responsible_id=$2)',[id,onlyOwn(person,'sales')?person.id:null])).rowCount);
}
export async function saleById(person:Principal,id:string) {
  if(!await ensureLeadAccess(person,id)) return null;
  return (await queryPostgres<Sale>(saleProjection+' WHERE l.id=$1',[id])).rows[0]??null;
}
export async function saveStage(person:Principal,value:ReturnType<typeof parseStage>) {
  if(!can(person,'sales')||!mayWrite(person,'sales')) throw new Error('forbidden');
  if(!await ensureLeadAccess(person,value.lead_id)) throw new Error('missing');
  await postgresTransaction(async connection=>{
    const lead=(await connection.query<{kind:string}>("SELECT payload->>'kind' AS kind FROM fortrace_leads WHERE id=$1 FOR UPDATE",[value.lead_id])).rows[0];
    if(!lead||lead.kind==='carrier') throw new Error('missing');
    const previous=(await connection.query<{revision:number;responsible_id:string|null}>('SELECT * FROM fortrace_tms_sales WHERE lead_id=$1 FOR UPDATE',[value.lead_id])).rows[0]??null;
    if((previous?.revision??0)!==value.revision) throw new Error('conflict');
    const own=onlyOwn(person,'sales')?person.id:null;
    if(own && previous?.responsible_id!==own) throw new Error('forbidden');
    const responsible=own||value.responsible_id||null;
    if(responsible&&!(await connection.query('SELECT 1 FROM fortrace_tms_people WHERE id=$1 AND NOT disabled',[responsible])).rowCount) throw new Error('link');
    await linked(connection,value.party_id,'parties',['customer','both']);
    const done=(await connection.query(`
      INSERT INTO fortrace_tms_sales (lead_id,stage,party_id,responsible_id,next_contact,reason,revision) VALUES ($1,$2,$3,$4,$5,$6,1)
      ON CONFLICT(lead_id) DO UPDATE SET stage=EXCLUDED.stage,party_id=EXCLUDED.party_id,responsible_id=EXCLUDED.responsible_id,
      next_contact=EXCLUDED.next_contact,reason=EXCLUDED.reason,revision=fortrace_tms_sales.revision+1,updated_at=now()
      RETURNING *
    `,[value.lead_id,value.stage,value.party_id||null,responsible,value.next_contact||null,value.reason])).rows[0];
    // Site inbox and pipeline represent the same lead.
    const inboxStatus=value.stage==='new'?'new':value.stage==='lost'?'closed':value.stage==='won'?'done':'active';
    await connection.query('UPDATE fortrace_leads SET status=$2,revision=revision+1,updated_at=now() WHERE id=$1',[value.lead_id,inboxStatus]);
    await audit(connection,person,'sales',value.lead_id,'stage',previous,done);
  });
}
export function personKey(person:Principal) { return person.id||'owner:'+person.email; }
export async function saveView(person:Principal,kind:string,name:string,criteria:Record<string,string>,remove=false) {
  scope(person,kind);
  if(remove) return queryPostgres('DELETE FROM fortrace_tms_views WHERE principal=$1 AND area=$2 AND name=$3',[personKey(person),kind,name]);
  return queryPostgres(`INSERT INTO fortrace_tms_views VALUES ($1,$2,$3,$4) ON CONFLICT(principal,area,name) DO UPDATE SET criteria=EXCLUDED.criteria`,
    [personKey(person),kind,name,JSON.stringify(criteria)]);
}
export async function savedViews(person:Principal,kind:string) {
  scope(person,kind);
  return (await queryPostgres<{name:string;criteria:Record<string,string>}>('SELECT name,criteria FROM fortrace_tms_views WHERE principal=$1 AND area=$2 ORDER BY name LIMIT 24',[personKey(person),kind])).rows;
}
export const salesStageLabel=(value:string)=>salesStages[value as keyof typeof salesStages]??value;

export async function recordView(person:Principal,kind:string,id:string) {
  if(!['drivers','documents'].includes(kind)) return;
  await queryPostgres('INSERT INTO fortrace_tms_audit (actor,kind,entity_id,event) VALUES ($1,$2,$3,$4)',[person.email,kind,id,'read']);
}
export async function auditLog(person:Principal,filter:string) {
  if(!can(person,'staff')) throw new Error('forbidden');
  return (await queryPostgres<Audit&{kind:string;entity_id:string}>(`
    SELECT id,actor,kind,entity_id,event,occurred_at FROM fortrace_tms_audit
    WHERE ($1='' OR strpos(lower(concat_ws(' ',actor,kind,event,entity_id::text)),lower($1))>0)
    ORDER BY id DESC LIMIT 150
  `,[filter])).rows;
}
