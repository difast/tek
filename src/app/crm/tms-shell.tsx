'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { logout } from './actions';

export type MenuGroup={title:string;items:{href:string;label:string;icon:string}[]};
export function TmsShell({groups,user,children}:{groups:MenuGroup[];user:string;children:ReactNode}) {
  const pathname=usePathname();
  const publicLogin=pathname==='/crm/login';
  const [dark,setDark]=useState(false);
  const [compact,setCompact]=useState(false);
  const [open,setOpen]=useState(false);
  const menuButton=useRef<HTMLButtonElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    try {
      setDark((localStorage.getItem('fortrace-tms-theme')||'light')==='dark');
      setCompact(localStorage.getItem('fortrace-tms-navigation')==='compact');
    } catch { /* Default appearance remains available. */ }
  },[]);
  useEffect(()=>{
    if(!open) return;
    closeButton.current?.focus();
    function dismiss(event:KeyboardEvent) {
      if(event.key!=='Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    }
    document.addEventListener('keydown',dismiss);
    return ()=>document.removeEventListener('keydown',dismiss);
  },[open]);
  function closeMenu() {
    setOpen(false);
    menuButton.current?.focus();
  }
  function theme() {setDark(!dark);try{localStorage.setItem('fortrace-tms-theme',dark?'light':'dark');}catch{}}
  function collapse(){setCompact(!compact);try{localStorage.setItem('fortrace-tms-navigation',compact?'wide':'compact');}catch{}}
  if(publicLogin||!user) return <div className="crm tms-login-page"><div className="wrap">{children}</div></div>;
  return <div className="crm tms" data-theme={dark?'dark':'light'} data-compact={compact} data-open={open}>
    {open&&<div className="tms-menu-backdrop" aria-hidden="true" onClick={closeMenu}/>}
    <aside className="tms-sidebar" id="tms-navigation" aria-label="Навигация CRM">
      <Link href="/crm/dashboard" className="tms-brand" aria-label="Фортрейс CRM">
        <img src="/brand/favicon.svg" width="36" height="36" alt=""/><span>ФОРТРЕЙС<small>CRM / TMS</small></span>
      </Link>
      <button ref={closeButton} type="button" className="tms-toggle tms-mobile-toggle tms-close-menu" onClick={closeMenu}>Закрыть меню</button>
      <nav>{groups.map(group=><div className="tms-menu" key={group.title}>
        {group.title&&<p>{group.title}</p>}
        {group.items.map(item=>{
          const current=item.href==='/crm'?pathname==='/crm':pathname===item.href||pathname.startsWith(item.href+'/');
          return <Link href={item.href} key={item.href} aria-label={item.label} title={item.label} aria-current={current?'page':undefined} onClick={()=>setOpen(false)}>
            <span className="tms-menu-icon" aria-hidden>{item.icon}</span><span>{item.label}</span>
          </Link>;
        })}
      </div>)}</nav>
    </aside>
    <div className="tms-main">
      <header className="tms-header">
        <button ref={menuButton} type="button" className="tms-toggle tms-mobile-toggle" aria-controls="tms-navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>Меню</button>
        <button type="button" className="tms-toggle tms-desktop-toggle" aria-controls="tms-navigation" aria-expanded={!compact} onClick={collapse}>{compact?'Развернуть меню':'Свернуть меню'}</button>
        <form className="tms-global-search" action="/crm/workspace/search" method="get">
          <input type="search" name="q" aria-label="Глобальный поиск" placeholder="Поиск по CRM" maxLength={150} required/>
          <button type="submit" className="tms-toggle">Найти</button>
        </form>
        <span className="tms-user">{user}</span>
        <button type="button" className="tms-toggle" onClick={theme}>{dark?'Светлая тема':'Тёмная тема'}</button>
        <form action={logout}><button className="tms-toggle" type="submit">Выйти</button></form>
      </header>
      <div className="tms-content">{children}</div>
    </div>
  </div>;
}
