import { InteriorHero, PageAction } from '@/components/interior';

export default function NotFound() {
  return <InteriorHero title="Страница не найдена" intro="Проверьте адрес или перейдите на главную страницу." path={[[ '/404','Ошибка 404' ]]}>
    <PageAction href="/" label="На главную"/>
  </InteriorHero>;
}
