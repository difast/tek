'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { analyticsConsentKey as key, analyticsEnabled as enabled, callTrackingUrl, metrikaId } from '@/lib/analytics-config';

const noticeKey = 'fortrace-cookie-notice';
const campaignKey = 'fortrace-campaign';
const sourceKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid'];
let callTrackingStarted = false;

declare global {
  interface Window {
    ym?: (id:number, command:string, ...params:unknown[]) => void;
    dataLayer?: Record<string,unknown>[];
    fortraceStartMetrika?: () => void;
    fortraceMetrikaPage?: string;
  }
}

export function analyticsAllowed() {
  try { return enabled && localStorage.getItem(key) === 'yes'; }
  catch { return false; }
}
export function attribution() {
  try { return analyticsAllowed() ? JSON.parse(sessionStorage.getItem(campaignKey) || '{}') : {}; }
  catch { return {}; }
}
export function track(event:string, params:Record<string,string> = {}) {
  if(!analyticsAllowed()) return;
  window.dataLayer?.push({event,...params});
  if(metrikaId) window.ym?.(metrikaId,'reachGoal',event,params);
}
function activate() {
  const params = new URLSearchParams(location.search);
  const campaign = Object.fromEntries(sourceKeys.flatMap(name => {
    const value = params.get(name)?.slice(0,160);
    return value ? [[name,value]] : [];
  }));
  try { if(Object.keys(campaign).length) sessionStorage.setItem(campaignKey,JSON.stringify(campaign)); }
  catch { /* Analytics can run without storing attribution. */ }
  window.dataLayer ??= [];
  if(metrikaId) {
    window.fortraceStartMetrika?.();
    if(window.fortraceMetrikaPage!==undefined && window.fortraceMetrikaPage!==location.pathname) {
      window.fortraceMetrikaPage=location.pathname;
      window.ym?.(metrikaId,'hit',location.href,{title:document.title});
    }
  }
  if(!callTrackingStarted && callTrackingUrl?.startsWith('https://')) {
    callTrackingStarted = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = callTrackingUrl;
    document.head.append(script);
  }
}

export function Analytics() {
  const pathname=usePathname();
  const [choice,setChoice] = useState<string|null>('loading');
  useEffect(() => {
    try { setChoice(localStorage.getItem(enabled?key:noticeKey)); }
    catch { setChoice(null); }
    const handleClick = (event:MouseEvent) => {
      if(location.pathname==='/crm' || location.pathname.startsWith('/crm/')) return;
      const link = (event.target as Element).closest('a');
      if(link?.protocol === 'tel:') track('phone_click');
      if(link?.protocol === 'mailto:') track('email_click');
    };
    document.addEventListener('click',handleClick);
    return () => document.removeEventListener('click',handleClick);
  },[]);
  const privatePage=pathname==='/crm' || pathname.startsWith('/crm/');
  useEffect(()=>{ if(!privatePage && enabled && analyticsAllowed()) activate(); },[pathname,privatePage]);
  if(privatePage) return null;
  function choose(value:string) {
    setChoice(value);
    try { localStorage.setItem(enabled?key:noticeKey,value); }
    catch { return; }
    if(value==='yes') activate();
    if(value==='no') {
      try { sessionStorage.removeItem(campaignKey); }
      finally { if(window.fortraceMetrikaPage!==undefined || callTrackingStarted) location.reload(); }
    }
  }
  return <>
    {choice!==null && choice!=='loading' && <button type="button" className="cookie-settings" onClick={()=>setChoice(null)} aria-label="Управление настройками cookie">Настройки cookie</button>}
    {choice===null && <section className="cookies" aria-labelledby="cookies-title">
      <h2 id="cookies-title">Настройки cookie</h2>
      <p>{enabled ? 'Сохраняем ваш выбор в браузере. С вашего разрешения подключим аналитику посещений.' : 'Сайт сохраняет в браузере только ваш выбор по этому уведомлению. Аналитика сейчас отключена.'} <Link href="/cookies" target="_blank" rel="noopener noreferrer">Подробнее</Link></p>
      <div>{enabled ? <>
        <button className="button" type="button" onClick={()=>choose('yes')}>Разрешить</button>
        <button className="button outline" type="button" onClick={()=>choose('no')}>Отклонить</button>
      </> : <button className="button" type="button" onClick={()=>choose('seen')}>Понятно</button>}</div>
    </section>}
  </>;
}
