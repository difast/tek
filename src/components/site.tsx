import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MobileMenu } from './mobile-menu';
import { company, legal, nav, site } from '@/lib/config';
import { photos, publishedServices, steps, type Photo } from '@/lib/content';

export function Logo({footer=false}:{footer?:boolean}) {
  return <Link href="/" className="logo" aria-label="Фортрейс — главная">
    <Image src="/brand/horizontal.svg" alt="" width={240} height={60} priority={!footer}/>
    <span>Транспортно-логистическая компания</span>
  </Link>;
}
export function Action({href,children,secondary=false}:{href:string;children:ReactNode;secondary?:boolean}) {
  return <Link className={secondary?'button outline':'button'} href={href}>{children}<span className="arrow" aria-hidden="true"/></Link>;
}
export function TextLink({href,children}:{href:string;children:ReactNode}) {
  return <Link className="text-link" href={href}>{children}<span className="arrow" aria-hidden="true"/></Link>;
}
const main=nav.slice(0,4);
const utility=nav.slice(4);
export function Header() {
  return <header className="site-header">
    <div className="utility"><div className="wrap utility-inner">
      <span><i aria-hidden/> Организация перевозок по России</span>
      <nav aria-label="Корпоративная навигация">{utility.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav>
    </div></div>
    <div className="wrap main-nav">
      <Logo/>
      <nav className="desktop-menu" aria-label="Основная навигация">{main.map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav>
      <div className="head-cta"><Action href="/raschet">Рассчитать перевозку</Action></div>
      <MobileMenu links={nav}/>
    </div>
  </header>;
}
export function Contacts({full=false}:{full?:boolean}) {
  const tel=company.phone?.replace(/[^+\d]/g,'');
  const details=[['Организация',company.legalName],['ИНН',company.inn],['ОГРН / ОГРНИП',company.ogrn],['КПП',company.kpp],['ОКПО',company.okpo],['Юридический адрес',company.address],['Номер в реестре экспедиторов',company.registry]].filter(([,value])=>value);
  return <>
    {company.phone && <p><a href={`tel:${tel}`}>{company.phone}</a></p>}
    {company.email && <p><a href={`mailto:${company.email}`}>{company.email}</a></p>}
    {company.office ? <p>Операционный офис · {company.office}</p> : null}
    {full && details.length>0 && <dl className="data-list">{details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  </>;
}
export function Footer() {
  return <footer className="footer">
    <div className="wrap">
      <div className="footer-grid">
        <div><Logo footer/><p>Федеральная транспортно-логистическая компания. Автомобильные перевозки для бизнеса по России.</p></div>
        <div><h2>Услуги</h2>{publishedServices().slice(0,5).map(s=><Link key={s.slug} href={`/uslugi/${s.slug}`}>{s.title}</Link>)}<Link href="/transport">Транспорт</Link></div>
        <div><h2>Фортрейс</h2>{[...nav.slice(4),nav[1],nav[3]].map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</div>
        <div><h2>Контакты</h2><Contacts/><TextLink href="/raschet">Запросить расчёт</TextLink></div>
      </div>
      <div className="footer-bottom"><span>© Фортрейс</span>{legal.map(([href,label])=><Link key={href} href={href} target="_blank" rel="noopener noreferrer">{label}</Link>)}</div>
    </div>
  </footer>;
}
export function JsonLd({data}:{data:unknown}) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,'\\u003c')}}/>;
}
export function Breadcrumb({items}:{items:[string,string][]}) {
  const trail:[string,string][]=[['/','Главная'],...items];
  return <nav aria-label="Хлебные крошки" className="breadcrumbs">
    {trail.map(([href,label],i)=>i===trail.length-1?<span aria-current="page" key={href}>{label}</span>:<Link key={href} href={href}>{label}</Link>)}
    {site.url && <JsonLd data={{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:trail.map(([href,name],i)=>({'@type':'ListItem',position:i+1,name,item:new URL(href,site.url).toString()}))}}/>}
  </nav>;
}
export function PhotoFrame({photo,className='',sizes='(max-width: 720px) 100vw, 50vw',priority=false}:{photo:Photo;className?:string;sizes?:string;priority?:boolean}) {
  const [file,alt]=photos[photo];
  return <div className={`photo ${className}`}><Image src={`/media/${file}.webp`} alt={alt} fill sizes={sizes} preload={priority}/></div>;
}
export function SectionHead({title,children}:{title:string;children?:ReactNode}) {
  return <div className="section-heading"><h2>{title}</h2>{children}</div>;
}
export function Callout({title='Нужен расчёт перевозки?',text='Передайте маршрут и параметры груза. Подберём транспорт и подготовим индивидуальное предложение.'}:{title?:string;text?:string}) {
  return <section className="callout"><div className="wrap callout-inner"><div><h2>{title}</h2><p>{text}</p></div><Action href="/raschet">Рассчитать перевозку</Action></div></section>;
}
export function Process() {
  return <section className="section process"><div className="wrap"><SectionHead title="Как мы работаем"/>
    <ol>{steps.map(([name,description],i)=><li key={name}><span aria-hidden>{String(i+1).padStart(2,'0')}</span><h3>{name}</h3><p>{description}</p></li>)}</ol>
  </div></section>;
}
export function Geography({expanded=false}:{expanded?:boolean}) {
  return <section className={`section geography ${expanded?'geo-expanded':''}`}><div className="wrap">
    {!expanded && <SectionHead title="География перевозок"><TextLink href="/geografiya">О географии</TextLink></SectionHead>}
    <p className="section-intro">Организуем автомобильные грузоперевозки между регионами России. Подачу транспорта и сроки доставки уточняем по маршруту и условиям на площадках.</p>
    <figure className="route-map" aria-label="Карта направлений перевозок">
      <div className="map"><Image src="/brand/russia.svg" width={1090} height={510} alt="Схема транспортных направлений по России и выделенных регионов"/></div>
      <figcaption>
        <div className="map-caption"><span><i aria-hidden/> Основные транспортные направления</span><span>Города на схеме обозначают транспортные узлы.</span></div>
        <p className="map-mobile-nodes">Санкт-Петербург, Москва, Ростов-на-Дону, Казань, Екатеринбург, Новосибирск, Красноярск, Иркутск, Хабаровск, Владивосток.</p>
        <div className="map-detail">
          <Image src="/brand/ukraine-regions.svg" width={380} height={375} alt="Границы четырёх областей на увеличенном фрагменте. Буквы соответствуют списку."/>
          <div>
            <strong>Юго-западный фрагмент карты</strong>
            <dl className="map-key">
              <div><dt>А</dt><dd>Донецкая область (ДНР)</dd></div>
              <div><dt>Б</dt><dd>Луганская область (ЛНР)</dd></div>
              <div><dt>В</dt><dd>Запорожская область</dd></div>
              <div><dt>Г</dt><dd>Херсонская область</dd></div>
            </dl>
          </div>
        </div>
        <p className="map-disclaimer">Карта носит справочный характер и не является публичной офертой. Территорию обслуживания и возможность перевозки по конкретному маршруту уточняйте у наших логистов. Сроки, стоимость и условия перевозки согласовываются индивидуально.</p>
      </figcaption>
    </figure>
    {expanded && <div className="geo-notes"><article><h3>Запад и Юг</h3><p>Москва, Санкт-Петербург, Ростов-на-Дону и связи с Поволжьем.</p></article><article><h3>Поволжье, Урал и Сибирь</h3><p>Казань, Екатеринбург, Новосибирск, Красноярск и Иркутск.</p></article><article><h3>Дальний Восток</h3><p>Направления на Хабаровск и Владивосток с уточнением доступности транспорта.</p></article></div>}
  </div></section>;
}
export function Faq({items}:{items:[string,string][]}) {
  return <section className="faq"><h2>Вопросы и ответы</h2>{items.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden>+</span></summary><p>{answer}</p></details>)}</section>;
}
