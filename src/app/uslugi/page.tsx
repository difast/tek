import { Callout } from '@/components/site';
import { InteriorHero, Listing } from '@/components/interior';
import { publishedServices } from '@/lib/content';
import { seo } from '@/lib/seo';

const title='Услуги по автомобильным грузоперевозкам';
const intro='Организация перевозок для юридических лиц и ИП. Подбираем транспорт партнёров по маршруту, параметрам партии и условиям подачи.';
export const metadata=seo(title,intro,'/uslugi','yard');

export default function Services() {
  return <><InteriorHero title={title} intro={intro} path={[[ '/uslugi','Услуги' ]]} photo="yard" layout="offset"/>
    <section className="section"><div className="wrap"><Listing items={publishedServices().map(item=>({href:`/uslugi/${item.slug}`,title:item.title,intro:item.short,photo:item.photo}))}/></div></section>
    <Callout/>
  </>;
}
