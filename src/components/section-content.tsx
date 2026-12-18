import Link from 'next/link';
import { Action, Callout, Contacts, Faq, Geography, PhotoFrame, Process, SectionHead, TextLink } from './site';
import { CopyGrid } from './interior';
import { LeadForm } from './lead-form';
import { company, site } from '@/lib/config';
import { vehicles, bodyTypes, principles, publishedServices } from '@/lib/content';
import { articles, pressCategories } from '@/lib/sections';

export function TransportPage() {
  return <>
    <section className="section"><div className="wrap"><SectionHead title="Грузоподъёмность"/>
      <div className="vehicle-layout"><PhotoFrame photo="rigid"/><dl>{vehicles.map(([title,description])=><div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl></div>
    </div></section>
    <section className="section section-muted"><div className="wrap"><SectionHead title="Типы кузовов"/>
      <div className="body-grid">{bodyTypes.map(([title,description,photo])=><article key={title}><PhotoFrame photo={photo} sizes="(max-width: 720px) 100vw, 33vw"/><h3>{title}</h3><p>{description}</p></article>)}</div>
    </div></section>
    <section className="section"><div className="wrap narrow"><Faq items={[
      ['Кто предоставляет транспорт?','Машины предоставляют перевозчики, которых «Фортрейс» привлекает для конкретной заявки.'],
      ['Что нужно для выбора кузова?','Укажите вес, объём, размеры грузовых мест, способ погрузки и специальные требования к перевозке.'],
      ['Тоннаж определяет вместимость машины?','Грузоподъёмность и вместимость проверяются отдельно. Например, лёгкий объёмный груз может потребовать более длинный кузов.'],
    ]}/></div></section>
    <Callout/>
  </>;
}
export function GeographyPage() {
  return <>
    <Geography expanded/>
    <section className="section"><div className="wrap editorial-grid"><PhotoFrame photo="winter"/>
      <div><h2>Как проверяем маршрут</h2><p>Уточняем адреса и окна площадок, доступ к местам погрузки и возможные ограничения на проезд транспорта.</p><p>При расчёте учитываем сезонные условия, доступность партнёров, время подачи и особенности груза.</p>{publishedServices().some(service=>service.slug==='mezhdugorodnie-perevozki') && <TextLink href="/uslugi/mezhdugorodnie-perevozki">Междугородние грузоперевозки</TextLink>}</div>
    </div></section>
    <Callout/>
  </>;
}
export function CustomersPage() {
  return <>
    <section className="section"><div className="wrap"><CopyGrid items={[
      ['Договор и заявка','Согласуем договор и параметры отдельного рейса: маршрут, груз, окна подачи и выгрузки. Для регулярной работы фиксируем порядок подачи и подтверждения заявок.'],
      ['Данные о грузе','Передайте наименование, массу, объём, габариты каждого места, способ погрузки и требования к температуре или креплению.'],
      ['Согласование стоимости','Согласуем стоимость до подачи. Дополнительные точки, ожидание на площадке и другие условия обсуждаем до начала перевозки.'],
      ['Оплата','Возможна предоплата или оплата на индивидуальных договорных условиях. Срок и порядок расчётов фиксируем в договоре или заявке.'],
      ['Документы','Согласуем перечень транспортных и закрывающих документов, сроки и порядок передачи оригиналов по условиям договора.'],
      ['Регулярные рейсы','Собираем расписание отгрузок, типовые партии и требования площадок. Согласуем порядок обработки изменений графика.'],
    ]}/></div></section>
    <section className="section section-muted"><div className="wrap narrow"><Faq items={[
      ['Можно запросить коммерческое предложение на несколько маршрутов?','Да. Укажите основной маршрут в форме, а остальные направления и частоту рейсов перечислите в комментарии.'],
      ['Кто сообщает о ходе перевозки?','«Фортрейс» поддерживает связь с перевозчиком и информирует заказчика в согласованных контрольных точках.'],
      ['Как получить закрывающие документы?','Порядок передачи и сроки согласуем при оформлении заявки или договора.'],
    ]}/></div></section>
    <section className="section"><div className="wrap form-width"><LeadForm kind="commercial" source="/zakazchikam" id="cooperation" title="Запросить коммерческое предложение"/></div></section>
  </>;
}
export function CarriersPage() {
  return <>
    <section className="section"><div className="wrap editorial-grid">
      <div><h2>Подача заявки и проверка</h2><p>Укажите сведения об организации или ИП, доступные типы транспорта и рабочие направления. После первичного рассмотрения согласуем перечень документов для проверки.</p><p>Проверяем регистрационные данные, полномочия представителя, документы на транспорт и водителя, а также возможность исполнения условий конкретного рейса.</p></div>
      <div><h2>Как получить заказ</h2><ol className="line-list"><li>Передайте данные о компании и доступных машинах.</li><li>Согласуйте условия сотрудничества и порядок обмена документами.</li><li>Получайте предложения по подходящим направлениям и подтверждайте условия каждого рейса.</li></ol></div>
    </div></section>
    <section className="section section-muted"><div className="wrap form-width"><LeadForm kind="carrier" source="/perevozchikam" id="cooperation" title="Заявка перевозчика"/></div></section>
  </>;
}
export function AboutPage() {
  return <>
    <section className="section"><div className="wrap editorial-grid">
      <div><h2>Миссия</h2><p>Дать предприятиям понятный порядок организации перевозок по России: от единого запроса на транспорт до получения документов по доставке.</p><h2>Транспортные партнёры</h2><p>Подбираем перевозчика под конкретный маршрут. Сверяем документы и параметры транспорта до назначения машины.</p></div>
      <div><h2>Ответственность по заявке</h2><p>Согласуем с заказчиком стоимость, требования к подаче, режим информирования и комплект документов. При изменении условий координируем действия сторон.</p><h2>Стратегия развития</h2><p>Развиваем сеть проверенных перевозчиков, стандарты обработки заявок и сотрудничество с предприятиями на регулярных маршрутах внутри России.</p><TextLink href="/geografiya">География перевозок</TextLink></div>
    </div></section>
    <section className="section principles"><div className="wrap principle-layout"><h2>Принципы работы</h2><dl>{principles.map(([label,description])=><div key={label}><dt>{label}</dt><dd>{description}</dd></div>)}</dl></div></section>
    <Process/>
    <Callout/>
  </>;
}
export function PressPage() {
  return <section className="section"><div className="wrap press-grid">
    <aside><h2>Рубрики</h2><ul>{pressCategories.map(category=><li key={category}>{category}</li>)}</ul></aside>
    <div>{articles.map(article=><article key={article.slug}><span>{article.category}</span><h2><Link href={`/press-center/${article.slug}`}>{article.title}</Link></h2><p>{article.intro}</p><TextLink href={`/press-center/${article.slug}`}>Читать материал</TextLink></article>)}</div>
  </div></section>;
}
export function ContactPage() {
  return <section className="section"><div className="wrap editorial-grid"><div className="contact-details"><h2>Связь с компанией</h2><Contacts full/></div><div className="contact-actions">
    <Action href="/raschet">Рассчитать перевозку</Action><TextLink href="/zakazchikam#cooperation">Запросить коммерческое предложение</TextLink><TextLink href="/perevozchikam#cooperation">Подать заявку перевозчика</TextLink>
  </div></div></section>;
}
export function QuotePage() {
  return <section className="section section-muted"><div className="wrap quote-columns"><aside><h2>Для расчёта</h2><ul className="line-list"><li>Укажите города и плановую дату подачи машины.</li><li>Опишите партию, размеры и условия погрузки.</li><li>Оставьте контакты для согласования условий.</li></ul><TextLink href="/transport">Категории транспорта</TextLink></aside><LeadForm source="/raschet"/></div></section>;
}
export function LegalPage({section}:{section:string}) {
  const operator=company.legalName && company.address ? `${company.legalName}, ${company.address}` : 'оператор сайта «Фортрейс»';
  const contact=company.email || 'контакт, указанный в разделе «Контакты»';
  const content:Record<string,[string,string][]>={
    privacy:[
      ['Оператор',`Обработку осуществляет ${operator}. Политика применяется к данным, поступающим при заполнении форм сайта и использовании аналитики с разрешения посетителя.`],
      ['Какие данные обрабатываются','Имя и контактные данные представителя, сведения об организации или ИП, параметры груза и перевозки, данные о транспортных возможностях перевозчика, комментарии, сведения об отправке и версия согласия. При разрешении аналитики могут обрабатываться данные об устройстве, источнике перехода и взаимодействии с сайтом.'],
      ['Цели и основания','Данные заявки используются для ответа на обращение, расчёта перевозки, рассмотрения сотрудничества и подготовки договорных условий. Обработка осуществляется на основании согласия и иных применимых оснований, предусмотренных законодательством.'],
      ['Порядок обработки','Данные собираются через форму, записываются в журнал заявок, уточняются при необходимости и удаляются после достижения цели обработки либо при наличии иных предусмотренных законом оснований. Доступ предоставляется сотрудникам и уполномоченным исполнителям в пределах их задач.'],
      ['Права субъекта',`Запросить информацию, исправить сведения, отозвать согласие или обратиться с требованием о прекращении обработки можно через ${contact}. Оператор проверит полномочия заявителя и рассмотрит запрос в установленный законом срок.`],
    ],
    consent:[
      ['Кому предоставляется согласие',`Предоставляя данные и отмечая поле согласия в форме, я разрешаю обработку переданных сведений следующему оператору: ${operator}.`],
      ['Цель и состав данных','Согласие распространяется на рассмотрение заявки, связь по указанным контактам и подготовку условий сотрудничества. Обрабатываются данные представителя, телефон, электронная почта, сведения об организации или ИП и данные, которые я указываю в соответствующей форме.'],
      ['Действия с данными','Оператор вправе собирать, записывать, хранить, уточнять, использовать и удалять сведения для указанных целей с применением автоматизированных средств и без них.'],
      ['Срок и отзыв',`Согласие действует до достижения цели обработки или его отзыва. Для отзыва направьте обращение через ${contact}. В случаях, установленных законом, оператор вправе продолжить обработку на другом правовом основании.`],
    ],
    cookies:[
      ['Хранение настроек','Браузер может хранить ваш выбор в отношении аналитики. При разрешении аналитики сведения об источнике перехода сохраняются на время сеанса.'],
      ['Подключаемые сервисы','Если настроены Яндекс Метрика или коллтрекинг, их скрипты загружаются после разрешения аналитики. Подключённый поставщик может использовать cookie для учёта посещений и действий.'],
      ['Управление','Измените выбор кнопкой «Настройки cookie», если аналитика подключена. Удалить сохранённые данные можно в настройках браузера.'],
    ],
  };
  return <section className="section"><div className="wrap narrow prose">
    {!site.legalApproved && <p className="document-status">Проект документа. Подлежит юридической проверке и утверждению до публикации сайта.</p>}
    {content[section].map(([title,text])=><section key={title}><h2>{title}</h2><p>{text}</p></section>)}
    <TextLink href="/kontakty">Контакты</TextLink>
  </div></section>;
}
export function SuccessPage() {
  return <section className="section"><div className="wrap"><Action href="/">На главную</Action></div></section>;
}
