import { notFound } from 'next/navigation';
import { InteriorHero, PageAction } from '@/components/interior';
import { AboutPage, CarriersPage, ContactPage, CustomersPage, GeographyPage, PressPage, QuotePage, SuccessPage, TransportPage } from '@/components/section-content';
import { LegalPage } from '@/components/legal-page';
import { sections } from '@/lib/sections';
import { seo } from '@/lib/seo';

type Props={params:Promise<{section:string}>};
export const dynamicParams=false;
export function generateStaticParams(){return Object.keys(sections).map(section=>({section}));}
async function find(params:Props['params']){
  const {section}=await params;
  const item=Object.hasOwn(sections,section)?sections[section]:undefined;
  if(!item) notFound();
  return {item,section};
}
export async function generateMetadata({params}:Props) {
  const {item,section}=await find(params);
  return seo(item.title,item.intro,`/${section}`,item.photo,item.index!==false);
}
const pages={
  transport:TransportPage,geografiya:GeographyPage,zakazchikam:CustomersPage,perevozchikam:CarriersPage,
  'o-kompanii':AboutPage,'press-center':PressPage,kontakty:ContactPage,raschet:QuotePage,spasibo:SuccessPage,
};
export default async function Section({params}:Props) {
  const {item,section}=await find(params);
  const Body=pages[section as keyof typeof pages];
  const action=section==='perevozchikam'?'Стать партнёром':section==='zakazchikam'?'Обсудить сотрудничество':null;
  return <>
    <InteriorHero title={item.title} intro={item.intro} path={[[`/${section}`,item.title]]}
      photo={item.photo} layout={section==='perevozchikam'?'cover':section==='o-kompanii'?'offset':'split'}>
      {action && <PageAction href="#cooperation" label={action}/>}
    </InteriorHero>
    {Body ? <Body/> : <LegalPage section={section}/>}
  </>;
}
