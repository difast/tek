import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { crmPrincipal } from '@/lib/crm';
import { can } from '@/lib/tms/access';
import { TmsShell, type MenuGroup } from './tms-shell';
import './crm.css';
import './tms.css';

export const metadata:Metadata={title:'CRM',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';

const nav=[
  ['', [['/crm/dashboard','Панель управления','▦',''],['/crm','Входящие заявки','≡','sales']]],
  ['Коммерция',[['sales','Клиенты и продажи','◈','sales'],['marketing','Маркетинг','◉','marketing']]],
  ['Перевозки',[['orders','Заказы','▤','orders'],['logistics','Логистика','↗','logistics'],['counterparties','Контрагенты','◇','sales']]],
  ['Контроль',[['security','Безопасность','◇','security'],['insurance','Страхование','◫','insurance'],['legal','Юридический отдел','§','legal']]],
  ['Управление',[['finance','Финансы','₽','finance'],['documents','Документы','▧','documents'],['analytics','Аналитика','▥','analytics']]],
  ['Система',[['notifications','Уведомления','◌',''],['tasks','Задачи','✓','tasks'],['staff','Сотрудники','◉','staff'],['audit','Журнал аудита','▤','staff'],['settings','Настройки','⚙','settings'],['integrations','Интеграции','↔','settings']]],
] as const;
export default async function CrmLayout({children}:{children:ReactNode}) {
  const actor=await crmPrincipal();
  const groups:MenuGroup[]=!actor?[]:nav.map(([title,items])=>({title,items:items.filter(item=>!item[3]||can(actor,item[3])).map(([path,label,icon])=>({
    href:path.startsWith('/')?path:'/crm/workspace/'+path,label,icon,
  }))})).filter(group=>group.items.length);
  return <TmsShell groups={groups} user={actor?.name||''}>{children}</TmsShell>;
}
