'use client';

import Link from 'next/link';
import { useRef } from 'react';

export function MobileMenu({links}:{links:readonly (readonly [string,string])[]}) {
  const menu=useRef<HTMLDetailsElement>(null);
  const summary=useRef<HTMLElement | null>(null);
  function close() { if(menu.current) menu.current.open=false; }
  return <details ref={menu} className="mobile-menu" onKeyDown={event=>{
    if(event.key==='Escape') { close();summary.current?.focus(); }
  }}>
    <summary ref={node=>{summary.current=node;}}>Меню <span className="menu-icon" aria-hidden/></summary>
    <nav aria-label="Мобильная навигация">
      {links.map(([href,label])=><Link key={href} href={href} onClick={close}>{label}</Link>)}
      <Link href="/raschet" className="button" onClick={close}>Рассчитать перевозку <span className="arrow" aria-hidden/></Link>
    </nav>
  </details>;
}
