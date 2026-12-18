'use client';

import { useCallback, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';

const refreshInterval=10_000;

export function CrmRefresh() {
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  const refresh=useCallback(()=>{
    if(document.visibilityState==='visible' && !pending) startTransition(()=>router.refresh());
  },[pending,router]);

  useEffect(()=>{
    const timer=window.setInterval(refresh,refreshInterval);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[refresh]);

  return <div className="crm-refresh" aria-busy={pending}>
    <span className="crm-live">Автообновление каждые 10 с</span>
    <button type="button" className="button outline" onClick={refresh} disabled={pending}>Обновить</button>
  </div>;
}
