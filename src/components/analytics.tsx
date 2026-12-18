'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const key = 'fortrace-analytics-consent';
const campaignKey = 'fortrace-campaign';
const sourceKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid'];
const counter = process.env.NEXT_PUBLIC_METRIKA_ID;
const enabled = !!(counter || process.env.NEXT_PUBLIC_CALLTRACKING_SCRIPT_URL);
let initialized = false;
let lastPage: string | undefined;

declare global {
  interface Window {
    ym?: (id:number, command:string, ...params:unknown[]) => void;
    dataLayer?: Record<string,unknown>[];
  }
}

export function analyticsAllowed() {
  return localStorage.getItem(key) === 'yes';
}
export function attribution() {
  return analyticsAllowed() ? JSON.parse(sessionStorage.getItem(campaignKey) || '{}') : {};
}
export function track(event:string, params:Record<string,string> = {}) {
  if(!analyticsAllowed()) return;
  window.dataLayer?.push({event,...params});
  if(counter && /^\d+$/.test(counter)) window.ym?.(Number(counter),'reachGoal',event,params);
}
function activate() {
  const params = new URLSearchParams(location.search);
  const campaign = Object.fromEntries(sourceKeys.flatMap(name => {
    const value = params.get(name)?.slice(0,160);
    return value ? [[name,value]] : [];
  }));
  if(Object.keys(campaign).length) sessionStorage.setItem(campaignKey,JSON.stringify(campaign));
  const page = location.pathname;
  if(initialized) {
    if(counter && page!==lastPage) window.ym?.(Number(counter),'hit',location.href,{title:document.title});
    lastPage=page;
    return;
  }
  lastPage=page;
  initialized = true;
  window.dataLayer ??= [];
  if(counter && /^\d+$/.test(counter)) {
    const queue:Parameters<NonNullable<Window['ym']>>[] = [];
    window.ym ??= Object.assign((...args:Parameters<NonNullable<Window['ym']>>) => queue.push(args), {a:queue,l:Date.now()});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.append(script);
    window.ym(Number(counter),'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false});
  }
  const callTracking = process.env.NEXT_PUBLIC_CALLTRACKING_SCRIPT_URL;
  if(callTracking?.startsWith('https://')) {
    const script = document.createElement('script');
    script.async = true;
    script.src = callTracking;
    document.head.append(script);
  }
}

export function Analytics() {
  const pathname=usePathname();
  const [choice,setChoice] = useState<string|null>('loading');
  useEffect(() => {
    setChoice(localStorage.getItem(key));
    const handleClick = (event:MouseEvent) => {
      const link = (event.target as Element).closest('a');
      if(link?.protocol === 'tel:') track('phone_click');
      if(link?.protocol === 'mailto:') track('email_click');
    };
    document.addEventListener('click',handleClick);
    return () => document.removeEventListener('click',handleClick);
  },[]);
  useEffect(()=>{ if(enabled && analyticsAllowed()) activate(); },[pathname]);
  function choose(value:string) {
    localStorage.setItem(key,value);
    setChoice(value);
    if(value==='yes') activate();
    else {
      sessionStorage.removeItem(campaignKey);
      if(initialized) location.reload();
    }
  }
  if(!enabled) return null;
  return <>
    <button type="button" className="cookie-settings" onClick={()=>setChoice(null)} aria-label="Управление настройками cookie">Настройки cookie</button>
    {choice===null && <section className="cookies" aria-label="Настройки аналитики">
      <p>С вашего разрешения используем аналитику, чтобы оценивать работу сайта. <Link href="/cookies">Подробнее</Link></p>
      <div><button className="button" type="button" onClick={()=>choose('yes')}>Разрешить</button><button className="button outline" type="button" onClick={()=>choose('no')}>Отклонить</button></div>
    </section>}
  </>;
}
