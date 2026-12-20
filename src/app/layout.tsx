import type { Metadata } from 'next';
import '@fontsource-variable/golos-text';
import '@fontsource-variable/manrope';
import './styles.css';
import { company, site } from '@/lib/config';
import { Header, Footer, JsonLd } from '@/components/site';
import { Analytics } from '@/components/analytics';
import { MetrikaBootstrap } from '@/components/metrika-bootstrap';

export const metadata:Metadata = {
  metadataBase:site.url,
  title:{default:'Фортрейс — автомобильные грузоперевозки по России',template:'%s | Фортрейс'},
  applicationName:'Фортрейс',
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ru"><body>
    <MetrikaBootstrap/>
    <a href="#content" className="skip-link">К содержимому</a>
    <Header/>
    <main id="content">{children}</main>
    <Footer/>
    <Analytics/>
    {site.url && <JsonLd data={{'@context':'https://schema.org','@type':'Organization',name:'Фортрейс',alternateName:['ФОРТРЕЙС','FORTRACE'],legalName:company.legalName,url:site.url.toString(),logo:new URL('/brand/light.png',site.url).toString(),telephone:company.phone,email:company.email,taxID:company.inn,areaServed:{'@type':'Country',name:'Россия'},address:company.address}}/>}
  </body></html>;
}
