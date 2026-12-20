import { notFound } from 'next/navigation';
import { InteriorHero } from '@/components/interior';
import { Action, TextLink } from '@/components/site';
import { publishedServices } from '@/lib/content';
import { articles } from '@/lib/sections';
import { seo } from '@/lib/seo';

type Props={params:Promise<{slug:string}>};
export const dynamicParams=false;
export function generateStaticParams(){return articles.map(({slug})=>({slug}));}
async function find(params:Props['params']){
  const {slug}=await params;
  const article=articles.find(item=>item.slug===slug);
  if(!article) notFound();
  return article;
}
export async function generateMetadata({params}:Props){
  const item=await find(params);
  return seo(item.title,item.intro,`/press-center/${item.slug}`,item.photo??'planner');
}
export default async function Article({params}:Props){
  const item=await find(params);
  const service=publishedServices().find(entry=>entry.slug===item.service);
  return <>
    <InteriorHero title={item.title} intro={item.intro} photo={item.photo} layout="cover" path={[[ '/press-center','Пресс-центр' ],[`/press-center/${item.slug}`,item.title]]}/>
    <article className="section"><div className="wrap narrow prose">
      {item.sections.map(([name,copy])=><section key={name}><h2>{name}</h2>
        {(typeof copy==='string'?[copy]:copy).map(paragraph=><p key={paragraph}>{paragraph}</p>)}
      </section>)}
      {item.sources&&<section><h2>Источники</h2><ul>{item.sources.map(({title,href})=><li key={href}><TextLink href={href}>{title}</TextLink></li>)}</ul></section>}
      <div className="actions">
        <Action href="/raschet">Запросить расчёт перевозки</Action>
        {service&&<TextLink href={`/uslugi/${service.slug}`}>{service.title}</TextLink>}
      </div>
    </div></article>
  </>;
}
