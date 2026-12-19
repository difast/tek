import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { allowPostgresAttempt } from './postgres-store.mjs';
import { closeStaffSession, staffLogin, staffSession } from './tms/staff';
import { can, type Principal } from './tms/access';

const name='fortrace_crm_session';
const ttl=8*60*60;
const settings={httpOnly:true,secure:true,sameSite:'lax',path:'/crm'} as const;
export const leadKinds={quote:'Расчёт перевозки',commercial:'Коммерческое предложение',carrier:'Заявка перевозчика'};
export const statuses={new:'Новая',active:'В работе',done:'Завершена',closed:'Закрыта'} as const;
export const fields:Record<string,string>={
  company:'Организация',name:'Контактное лицо',email:'Электронная почта',phone:'Телефон',
  origin:'Город отправления',destination:'Город назначения',cargo:'Груз',weight:'Вес, кг',
  volume:'Объём, м³',dimensions:'Габариты',vehicle:'Тип транспорта',date:'Дата погрузки',
  conditions:'Особые условия',comment:'Комментарий к заявке',inn:'ИНН',region:'Регион',
  payload:'Грузоподъёмность, т',fleet:'Транспортных средств',lanes:'Рабочие направления',
};
const moscow={timeZone:'Europe/Moscow'};
const displayDate=new Intl.DateTimeFormat('ru-RU',{...moscow,day:'2-digit',month:'2-digit',year:'numeric'});
const displayTime=new Intl.DateTimeFormat('ru-RU',{...moscow,hour:'2-digit',minute:'2-digit'});
export function crmTimestamp(value:string) {
  const date=new Date(value);
  return Number.isFinite(date.getTime())
    ? {date:displayDate.format(date),time:displayTime.format(date)}
    : {date:'—',time:''};
}
export function isCrmStatus(value:string):value is keyof typeof statuses {
  return Object.hasOwn(statuses,value);
}
export function crmReady() {
  return Boolean(process.env.DATABASE_URL && process.env.CRM_LOGIN?.trim() && (process.env.CRM_PASSWORD?.length??0)>=20);
}
function signature(value:string) {
  return createHmac('sha256',process.env.CRM_PASSWORD!).update('fortrace-crm-session\0').update(process.env.CRM_LOGIN!.trim().toLowerCase()).update('\0').update(value).digest();
}
function equal(a:string,b:string) {
  const hash=(value:string)=>createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a),hash(b));
}
async function ownerAuthenticated() {
  if(!crmReady()) return false;
  const token=(await cookies()).get(name)?.value;
  if(!token || !/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expires,nonce,mac]=token.split('.');
  return Number(expires)>Math.floor(Date.now()/1000) && timingSafeEqual(Buffer.from(mac,'hex'),signature(`${expires}.${nonce}`));
}
export async function crmPrincipal():Promise<Principal|null> {
  if(!crmReady()) return null;
  if(await ownerAuthenticated()) return {id:null,name:'Владелец',email:process.env.CRM_LOGIN!.trim().toLowerCase(),roles:['director','admin']};
  return staffSession().catch(()=>null);
}
export async function crmAuthenticated() { return Boolean(await crmPrincipal()); }
export async function requireCrm(access?:string) {
  const person=await crmPrincipal();
  if(!person) redirect('/crm/login');
  if(access && !can(person,access)) redirect('/crm/dashboard?denied=1');
  return person;
}
export async function tryCrmLogin(login:string,password:string) {
  if(!crmReady()) return 'unavailable';
  const header=process.env.LEADS_CLIENT_IP_HEADER;
  const supplied=header?(await headers()).get(header)?.trim():undefined;
  const source=supplied && isIP(supplied)?supplied:'shared';
  const key=createHmac('sha256',process.env.CRM_PASSWORD!).update('fortrace-crm-rate\0').update(source).digest('hex');
  if(!await allowPostgresAttempt('login',key,Math.floor(Date.now()/900_000),10)) return 'limited';
  const validLogin=equal(login.trim().toLowerCase(),process.env.CRM_LOGIN!.trim().toLowerCase());
  const validPassword=equal(password,process.env.CRM_PASSWORD!);
  if(!validLogin || !validPassword)
    return !validLogin && await staffLogin(login.trim().toLowerCase(),password) ? 'staff' : 'invalid';
  const value=`${Math.floor(Date.now()/1000)+ttl}.${randomBytes(16).toString('hex')}`;
  (await cookies()).set(name,`${value}.${signature(value).toString('hex')}`,{...settings,maxAge:ttl});
  return 'ok';
}
export async function forgetCrmSession() {
  await closeStaffSession();
  (await cookies()).set(name,'',{...settings,maxAge:0});
}
