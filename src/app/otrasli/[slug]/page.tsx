import { notFound } from 'next/navigation';
import { Callout, PhotoFrame, TextLink } from '@/components/site';
import { InteriorHero, PageAction } from '@/components/interior';
import { industries, publishedServices } from '@/lib/content';
import { seo } from '@/lib/seo';

type Props={params:Promise<{slug:string}>};
export const dynamicParams=false;
export function generateStaticParams() { return industries.map(({slug})=>({slug})); }
async function find(params:Props['params']) {
  const {slug}=await params;
  const item=industries.find(i=>i.slug===slug);
  if(!item) notFound();
  return item;
}
export async function generateMetadata({params}:Props) {
  const item=await find(params);
  return seo(`Логистика — ${item.title}`,item.intro,`/otrasli/${item.slug}`,item.photo);
}
export default async function Industry({params}:Props) {
  const item=await find(params);
  const path=`/otrasli/${item.slug}`;
  const service=publishedServices().find(s=>s.slug===item.service);
  return <>
    <InteriorHero title={item.title} intro={item.intro} photo={item.photo} layout="offset" path={[[ '/otrasli','Отраслевые решения' ],[path,item.title]]}><PageAction href="/raschet" label="Запросить перевозку"/></InteriorHero>
    <section className="section"><div className="wrap industry-detail">
      <h2>Задачи перевозки</h2>
      <dl>{item.tasks.map(([title,text])=><div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
    </div></section>
    <section className="section section-muted"><div className="wrap editorial-grid"><PhotoFrame photo={item.photo==='pallets'?'dock':'pallets'}/>
      <div><h2>Что указать в заявке</h2><p>{item.preparation}</p>{service && <TextLink href={`/uslugi/${service.slug}`}>{service.title}</TextLink>}</div>
    </div></section>
    <Callout/>
  </>;
}
