import { notFound } from 'next/navigation';
import { InteriorHero } from '@/components/interior';
import { TextLink } from '@/components/site';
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
  return seo(item.title,item.intro,`/press-center/${item.slug}`,'planner');
}
export default async function Article({params}:Props){
  const item=await find(params);
  return <><InteriorHero title={item.title} intro={item.intro} path={[[ '/press-center','Пресс-центр' ],[`/press-center/${item.slug}`,item.title]]}/>
    <article className="section"><div className="wrap narrow prose">{item.sections.map(([name,copy])=><section key={name}><h2>{name}</h2><p>{copy}</p></section>)}<TextLink href="/raschet">Перейти к заявке на перевозку</TextLink></div></article></>;
}
