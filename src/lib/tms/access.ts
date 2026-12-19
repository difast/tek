export const roles={
  director:'Генеральный директор',admin:'Администратор',sales_head:'Руководитель продаж',sales:'Менеджер по продажам',
  logistics_head:'Руководитель логистики',logistics:'Логист',coordinator:'Координатор',
  security:'Служба безопасности',finance:'Финансовый специалист',accounting:'Бухгалтер',
  legal:'Юрист',marketing:'Маркетолог',
};
export type Role=keyof typeof roles;
export type Principal={id:string|null;name:string;email:string;roles:Role[]};
const grants:Record<Role,readonly string[]>={
  director:['*'],admin:['*'],
  sales_head:['sales','orders','documents','tasks','analytics'],sales:['sales','orders','tasks'],
  logistics_head:['logistics','orders','drivers','sales','documents','insurance','tasks','analytics'],
  logistics:['logistics','orders','drivers','sales','tasks'],coordinator:['logistics','orders','tasks'],
  security:['security','drivers','sales','orders','insurance','documents','tasks','analytics'],
  finance:['finance','orders','sales','insurance','tasks','analytics'],accounting:['finance','orders','sales','documents','tasks','analytics'],
  legal:['legal','orders','sales','documents','insurance','tasks','analytics'],
  marketing:['marketing','tasks','analytics'],
};
export function can(person:Principal,access:string) {
  return person.roles.some(role=>grants[role]?.includes('*') || grants[role]?.includes(access));
}
export function onlyOwn(person:Principal,access:string) {
  if(!['sales','orders','logistics','tasks','drivers'].includes(access)) return false;
  const authorized=person.roles.filter(role=>grants[role]?.includes('*')||grants[role]?.includes(access));
  return authorized.length>0&&authorized.every(role=>['sales','logistics','coordinator'].includes(role));
}
export const sensitivePartyFinance=['tax_mode','vat_terms','credit_limit','bank','payment_terms'];
export const sensitiveFinance=['model','turnover','carrier_cost','fee','reimbursed','insurance_cost','other_cost','own_revenue','own_cost','vat_out','vat_in','tax_base','estimated_tax','plan_profit','terms'];

const operations:Record<Role,readonly string[]>={
  director:['*'],admin:['*'],
  sales_head:['sales','parties','orders','documents','tasks'],sales:['sales','parties','orders','tasks'],
  logistics_head:['orders','events','drivers','vehicles','tasks'],logistics:['orders','events','drivers','vehicles','tasks'],
  coordinator:['events','tasks'],security:['reviews','incidents','exceptions','drivers','tasks'],
  finance:['ledger','policies','claims','tasks'],accounting:['ledger','documents','tasks'],
  legal:['legal','documents','claims','tasks'],marketing:['channels','campaigns','tasks'],
};
export function mayWrite(person:Principal,kind:string) {
  return person.roles.some(role=>operations[role]?.includes('*')||operations[role]?.includes(kind));
}
