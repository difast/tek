import { notFound } from 'next/navigation';
import { LeadForm } from '@/components/lead-form';
import { InteriorHero, PageAction } from '@/components/interior';
import { Faq, JsonLd, PhotoFrame, Process, TextLink } from '@/components/site';
import { site } from '@/lib/config';
import { industries, publishedServices } from '@/lib/content';
import { seo } from '@/lib/seo';

type Props={params:Promise<{slug:string}>};
export const dynamicParams=false;
export function generateStaticParams() { return publishedServices().map(({slug})=>({slug})); }
async function find(params:Props['params']) {
  const {slug}=await params;
  const service=publishedServices().find(item=>item.slug===slug);
  if(!service) notFound();
  return service;
}
export async function generateMetadata({params}:Props) {
  const item=await find(params);
  return seo(item.title+' по России',item.short,`/uslugi/${item.slug}`,item.photo);
}
export default async function ServicePage({params}:Props) {
  const item=await find(params);
  const path=`/uslugi/${item.slug}`;
  const related=industries.filter(industry=>industry.service===item.slug);
  return <>
    <InteriorHero title={item.title} intro={item.intro} photo={item.photo} layout={item.layout} path={[[ '/uslugi','Услуги' ],[path,item.title]]}>
      <PageAction href="#quote-form" label="Рассчитать перевозку"/>
    </InteriorHero>
    <section className={`section service-body approach-${item.layout}`}><div className="wrap editorial-grid">
      <div><h2>Для каких задач</h2><p>{item.audience}</p><h2>Подходящий транспорт</h2><p>{item.transport}</p><TextLink href="/transport">Посмотреть категории транспорта</TextLink></div>
      <div><h2>Как организуем перевозку</h2><ol className="line-list">{item.specifics.map(detail=><li key={detail}>{detail}</li>)}</ol><h2>Что влияет на стоимость</h2><p>{item.pricing}</p></div>
      {item.layout==='offset' && <PhotoFrame photo={item.slug==='korporativnye-perevozki'?'dock':'rigid'}/>}
    </div></section>
    <Process/>
    <section className="section"><div className="wrap narrow"><Faq items={item.faq}/>{related.length>0 && <div className="related"><h2>Отраслевые решения</h2>{related.map(i=><TextLink href={`/otrasli/${i.slug}`} key={i.slug}>{i.title}</TextLink>)}</div>}</div></section>
    <section className="section section-muted"><div className="wrap"><LeadForm format="compact" source={path} title="Запрос стоимости перевозки"/></div></section>
    {site.url && <JsonLd data={{'@context':'https://schema.org','@type':'Service',name:item.title,description:item.short,provider:{'@type':'Organization',name:'Фортрейс',url:site.url.toString()},areaServed:'Россия',url:new URL(path,site.url).toString()}}/>}
  </>;
}
