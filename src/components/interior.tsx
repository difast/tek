import type { ReactNode } from 'react';
import Link from 'next/link';
import { Action, Breadcrumb, PhotoFrame, TextLink } from './site';
import type { Photo } from '@/lib/content';

export function InteriorHero({title,intro,path,photo,layout='split',children}:{title:string;intro:string;path:[string,string][];photo?:Photo;layout?:'split'|'cover'|'offset';children?:ReactNode}) {
  return <section className={`interior-hero ${photo?layout:'plain'}`}>
    {photo && layout==='cover' && <PhotoFrame photo={photo} sizes="100vw" priority/>}
    <div className="wrap">
      <Breadcrumb items={path}/>
      <div className="interior-layout">
        <div className="interior-copy"><div className="brand-line" aria-hidden><i/><i/><i/></div><h1>{title}</h1><p>{intro}</p>{children}</div>
        {photo && layout!=='cover' && <PhotoFrame photo={photo} priority/>}
      </div>
    </div>
  </section>;
}
export function Listing({items}:{items:{href:string;title:string;intro:string;photo:Photo}[]}) {
  return <div className="listing">{items.map((item,index)=><article key={item.href}>
    {index%3===0 && <Link href={item.href} aria-label={item.title}><PhotoFrame photo={item.photo}/></Link>}
    <div><h2><Link href={item.href}>{item.title}</Link></h2><p>{item.intro}</p><TextLink href={item.href}>Подробнее</TextLink></div>
  </article>)}</div>;
}
export function CopyGrid({items}:{items:[string,string][]}) {
  return <div className="copy-grid">{items.map(([title,text])=><article key={title}><h2>{title}</h2><p>{text}</p></article>)}</div>;
}
export function PageAction({href,label}:{href:string;label:string}) {
  return <div className="actions"><Action href={href}>{label}</Action></div>;
}
