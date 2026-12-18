import { Callout } from '@/components/site';
import { InteriorHero, Listing } from '@/components/interior';
import { industries } from '@/lib/content';
import { seo } from '@/lib/seo';

const title='Отраслевые решения';
const intro='Условия перевозки зависят от того, как предприятие выпускает, хранит и принимает груз. Согласуем параметры рейса с рабочим процессом ваших площадок.';
export const metadata=seo(title,intro,'/otrasli','plant');
export default function IndustriesPage() {
  return <><InteriorHero title={title} intro={intro} path={[[ '/otrasli',title ]]} photo="plant" layout="cover"/>
    <section className="section"><div className="wrap"><Listing items={industries.map(item=>({href:`/otrasli/${item.slug}`,title:item.title,intro:item.intro,photo:item.photo}))}/></div></section>
    <Callout/>
  </>;
}
