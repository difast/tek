import Link from 'next/link';
import { requireCrm, isCrmStatus, leadKinds, statuses, crmTimestamp } from '@/lib/crm';
import { listCrmLeads } from '@/lib/postgres-store.mjs';
import { onlyOwn } from '@/lib/tms/access';
import { CrmRefresh } from './refresh-control';

const pageSize=25;
function pageLink(status:string,search:string,page:number) {
  return `/crm?${new URLSearchParams({status,q:search,page:String(page)})}`;
}

export default async function CrmHome({searchParams}:{searchParams:Promise<{status?:string;q?:string;page?:string;error?:string}>}) {
  const actor=await requireCrm('sales');
  const params=await searchParams;
  const status=typeof params.status==='string' && isCrmStatus(params.status)?params.status:'';
  const search=typeof params.q==='string'?params.q.trim().slice(0,150):'';
  const page=typeof params.page==='string' && /^\d{1,4}$/.test(params.page)?Math.max(1,Number(params.page)):1;
  const rows=await listCrmLeads({status,search,offset:(page-1)*pageSize,limit:pageSize+1,responsible:onlyOwn(actor,'sales')?actor.id:null}).catch(()=>null);
  return <section>
    <div className="crm-top"><h1>Заявки</h1><Link href="/crm/workspace/sales">Воронка продаж</Link></div>
    <div className="crm-toolbar"><form method="get" className="crm-filters">
      <label>Поиск<input type="search" name="q" maxLength={150} defaultValue={search} placeholder="Компания, телефон, маршрут"/></label>
      <label>Статус<select name="status" defaultValue={status}><option value="">Все статусы</option>
        {Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button className="button" type="submit">Найти</button>
    </form><CrmRefresh/></div>
    {params.error==='invalid' && <p className="crm-error" role="alert">Проверьте данные заявки и повторите сохранение.</p>}
    {rows===null ? <p role="alert">Не удалось загрузить заявки. Повторите позже.</p> : rows.length===0 ? <p>Заявки не найдены.</p> :
      <div className="crm-table-wrap" role="region" aria-label="Список заявок" tabIndex={0}><table>
        <thead><tr><th scope="col">Заявка</th><th scope="col">Контакт</th><th scope="col">Маршрут</th><th scope="col">Статус</th><th scope="col">Поступила</th></tr></thead>
        <tbody>{rows.slice(0,pageSize).map(({id,payload,status})=>{
          const values=payload.values;
          const received=crmTimestamp(payload.receivedAt);
          return <tr key={id}><th scope="row"><Link href={`/crm/${id}`}>{leadKinds[payload.kind]}</Link><small>{id.slice(0,8)}</small></th>
            <td>{values.company || values.name || values.phone || '—'}
              {values.company && values.name && <small>{values.name}</small>}
              {(values.company || values.name) && values.phone && <small>{values.phone}</small>}</td>
            <td>{[values.origin,values.destination].filter(Boolean).join(' → ') || values.lanes || '—'}</td>
            <td><span className="crm-status" data-status={status}>{isCrmStatus(status)?statuses[status]:'—'}</span></td>
            <td><time dateTime={payload.receivedAt}>{received.date}<small>{received.time && `${received.time} МСК`}</small></time></td>
          </tr>;
        })}</tbody>
      </table></div>}
    {(page>1 || (rows?.length??0)>pageSize) && <nav className="crm-pages" aria-label="Страницы заявок">
      {page>1 && <Link href={pageLink(status,search,page-1)}>Назад</Link>}
      <span>Страница {page}</span>
      {(rows?.length??0)>pageSize && page<9999 && <Link href={pageLink(status,search,page+1)}>Далее</Link>}
    </nav>}
  </section>;
}
