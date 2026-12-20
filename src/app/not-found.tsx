import type { Metadata } from 'next';
import { Action, PhotoFrame, TextLink } from '@/components/site';

export const metadata:Metadata={
  title:'Страница не найдена',
  description:'Вернитесь на главную, выберите услугу или запросите расчёт перевозки.',
  robots:{index:false,follow:false},
};

export default function NotFound() {
  return <section className="not-found" aria-labelledby="not-found-title">
    <div className="wrap not-found-layout">
      <div className="not-found-copy">
        <div className="brand-line" aria-hidden><i/><i/><i/></div>
        <h1 id="not-found-title">Страница не найдена</h1>
        <p>Проверьте адрес или выберите нужный раздел сайта.</p>
        <div className="actions">
          <Action href="/">На главную</Action>
          <Action href="/uslugi" secondary>Наши услуги</Action>
        </div>
        <TextLink href="/raschet">Запросить расчёт перевозки</TextLink>
      </div>
      <div className="not-found-visual" aria-hidden="true">
        <PhotoFrame photo="night" sizes="(max-width: 720px) 100vw, 48vw"/>
        <span>404</span>
      </div>
    </div>
  </section>;
}
