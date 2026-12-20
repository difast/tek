import { getImageProps } from 'next/image';
import Link from 'next/link';
import { Action, Callout, Geography, PhotoFrame, Process, SectionHead, TextLink } from '@/components/site';
import { LeadForm } from '@/components/lead-form';
import { industries, principles, publishedServices, vehicles, bodyTypes } from '@/lib/content';
import { seo } from '@/lib/seo';

export const metadata={
  ...seo('Автомобильные грузоперевозки по России','Фортрейс организует междугородние автомобильные грузоперевозки для бизнеса по России. Подбор транспорта от 1,5 до 20 тонн. Индивидуальный расчёт стоимости.','/'),
  verification:{yandex:'f64028c51cd36049'},
};

const { props: heroDesktop }=getImageProps({src:'/media/hero.webp',alt:'',fill:true,sizes:'100vw',fetchPriority:'high',loading:'eager'});
const { props: heroMobile }=getImageProps({src:'/media/hero-mobile.webp',alt:'',fill:true,sizes:'100vw'});

export default function Home() {
  const services=publishedServices();
  const [first,...more]=services.slice(0,6);
  return <>
    <section className="home-hero">
      <picture className="hero-images">
        <source media="(max-width: 590px)" srcSet={heroMobile.srcSet} sizes={heroMobile.sizes}/>
        <img {...heroDesktop}/>
      </picture>
      <div className="hero-overlay"/>
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <div className="brand-line" aria-hidden><i/><i/><i/></div>
          <h1>Движение<br/>вашего бизнеса</h1>
          <p className="hero-lead">Организация автомобильных<br className="desktop-break"/> грузоперевозок по всей России</p>
          <p className="hero-note">Транспортно-логистические решения для производственных, торговых и промышленных предприятий.</p>
          <div className="actions"><Action href="#quote-form">Рассчитать перевозку</Action><Action href="/uslugi" secondary>Наши услуги</Action></div>
        </div>
      </div>
      <div className="hero-corner" aria-hidden/>
    </section>
    <section className="quick-section"><div className="wrap"><LeadForm format="compact" kind="quote" source="/" title="Запросить стоимость перевозки"/></div></section>
    {first && <section className="section home-services"><div className="wrap">
      <SectionHead title="Услуги для бизнеса"><TextLink href="/uslugi">Все услуги</TextLink></SectionHead>
      <div className="service-composition">
        <Link href={`/uslugi/${first.slug}`} className="feature-service">
          <PhotoFrame photo="yard"/>
          <div><h3>{first.title}</h3><p>{first.short}</p><span className="arrow" aria-hidden/></div>
        </Link>
        <div className="service-list">
          {more.map(s=><Link href={`/uslugi/${s.slug}`} key={s.slug}><div><h3>{s.title}</h3><p>{s.short}</p></div><span className="arrow" aria-hidden/></Link>)}
        </div>
      </div>
    </div></section>}
    <Geography/>
    <section className="section industry-home"><div className="wrap">
      <SectionHead title="Отраслевые решения"><TextLink href="/otrasli">Все отрасли</TextLink></SectionHead>
      <div className="industry-composition">
        <PhotoFrame photo="pallets"/>
        <div className="industry-links">{industries.map(i=><Link href={`/otrasli/${i.slug}`} key={i.slug}>{i.title}<span className="arrow" aria-hidden/></Link>)}</div>
      </div>
    </div></section>
    <section className="section principles"><div className="wrap principle-layout">
      <div><h2>Почему<br/>«Фортрейс»</h2><p>Объединяем потребности заказчика с возможностями транспортных партнёров. Сопровождаем заявку от подбора машины до передачи документов.</p><TextLink href="/o-kompanii">О компании</TextLink></div>
      <dl>{principles.map(([label,description])=><div key={label}><dt>{label}</dt><dd>{description}</dd></div>)}</dl>
    </div></section>
    <Process/>
    <section className="section transport-home"><div className="wrap">
      <SectionHead title="Транспорт под задачу"><TextLink href="/transport">Категории транспорта</TextLink></SectionHead>
      <div className="transport-composition"><PhotoFrame photo="curtain"/><div><p>Подбираем машины транспортных партнёров по весу партии, габаритам, способу погрузки и требованиям к кузову.</p>
        <ul className="tonnage">{vehicles.map(([label])=><li key={label}>{label}</li>)}</ul><ul className="bodytypes">{bodyTypes.map(([label])=><li key={label}>{label}</li>)}</ul>
      </div></div>
    </div></section>
    <section className="audiences"><div className="wrap audiences-grid">
      <article><h2>Корпоративным заказчикам</h2><p>Согласуем регулярные рейсы, порядок приёма заявок и договорные условия для вашего предприятия.</p><Action href="/zakazchikam">Обсудить сотрудничество</Action></article>
      <article><h2>Перевозчикам</h2><p>Приглашаем транспортные компании и ИП на внутренние направления. Расскажите о машинах и маршрутах.</p><Action href="/perevozchikam" secondary>Стать партнёром</Action></article>
    </div></section>
    <Callout/>
  </>;
}
