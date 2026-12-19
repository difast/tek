export const salesStages={
  new:'Новый лид',contact:'Первичный контакт',needs:'Выявление потребности',quote:'Расчёт стоимости',
  offer:'Коммерческое предложение',negotiation:'Переговоры',agreement:'Согласование условий',
  contract:'Заключение договора',order:'Получение заказа',won:'Успешная сделка',lost:'Отказ',
};
export const orderStages={
  new:'Новая заявка',quote:'Расчёт стоимости',negotiation:'Согласование',sourcing:'Поиск перевозчика',
  assigned:'Перевозчик назначен',review:'Проверка безопасности',confirmed:'Подтверждён',arrived:'Машина подана',
  loading:'Погрузка',transit:'В пути',unloading:'Разгрузка',delivered:'Доставлен',
  documents:'Ожидание документов',payment:'Ожидание оплаты',closed:'Закрыт',problem:'Проблемный',cancelled:'Отменён',
};
export const orderTabs={general:'Общее',route:'Маршрут',participants:'Участники',finance:'Финансы',safety:'Безопасность',insurance:'Страхование',documents:'Документы',history:'История'};
export const orderModels={service:'Комплексная услуга',forwarding:'Экспедиция с отдельным вознаграждением',agency:'Посредническая модель'};
export const carrierChecks=[
  ['registration','ИНН, ОГРН и регистрация в ФНС'],['active','Действующий статус'],['founded','Дата регистрации'],
  ['authority','Руководитель и полномочия'],['accuracy','Недостоверные сведения'],['courts','Арбитраж'],
  ['enforcement','Исполнительные производства'],['bankruptcy','Банкротство'],['ati','Репутация АТИ.СУ'],
  ['bank','Банковские реквизиты'],['driver','Личность водителя'],['licence','Водительское удостоверение'],
  ['sts','СТС'],['ownership','Собственник транспорта'],['use','Основание использования'],
  ['policies','Страховые полисы'],['expiry','Сроки действия документов'],['permits','Пропуска и разрешения'],
  ['subcontract','Запрет несогласованного субподряда'],['matching','Соответствие машины и водителя заказу'],['clearance','Допуск к перевозке'],
] as const;
export const customerChecks=[
  ['registration','Регистрация в ФНС'],['active','Действующий статус'],['authority','Полномочия представителя'],
  ['courts','Арбитраж'],['enforcement','Исполнительные производства'],['bankruptcy','Банкротство'],
  ['finance','Финансовое состояние'],['discipline','Платёжная дисциплина'],['bank','Банковские реквизиты'],
  ['accuracy','Недостоверные сведения'],['reputation','Репутация'],['credit','Согласование кредитного лимита'],['clearance','Допуск к работе'],
] as const;
export const securityResources = {
  'Прозрачный бизнес ФНС':'https://pb.nalog.ru/','ЕГРЮЛ и ЕГРИП':'https://egrul.nalog.ru/',
  'Арбитражные дела':'https://kad.arbitr.ru/','ФССП':'https://fssp.gov.ru/iss/ip/',
  'Федресурс':'https://fedresurs.ru/','Реестр банкротства':'https://bankrot.fedresurs.ru/','АТИ.СУ':'https://ati.su/',
  'Госавтоинспекция':'https://гибдд.рф/','Ресурс бухгалтерской отчётности':'https://bo.nalog.ru/',
  'Ространснадзор':'https://rostransnadzor.gov.ru/','НСИС':'https://nsis.ru/',
  'Московский транспорт':'https://transport.mos.ru/','РНИС Москвы':'https://rnis.mos.ru/','Платон':'https://platon.ru/',
};
export const documentTypes={
  contracts:['Договор экспедиции','Договор с перевозчиком','Договор перевозки','Агентский договор','Дополнительное соглашение','Протокол разногласий','Соглашение о конфиденциальности','Доверенность','Соглашение об ЭДО'],
  commercial:['Коммерческое предложение','Заявка заказчика','Заявка перевозчику','Расчёт перевозки','Счёт на оплату'],
  transport:['Транспортная накладная','Поручение экспедитору','Экспедиторская расписка','Складская расписка','Акт приёма-передачи груза','Упаковочный лист','Документы на груз','Документы водителя','Документы транспорта','Пропуск или разрешение'],
  accounting:['УПД','Счёт-фактура','Акт оказанных услуг','Отчёт экспедитора','Отчёт агента','Акт сверки','Реестр перевозок','Подтверждение оплаты'],
  insurance:['Полис ответственности экспедитора','Полис ответственности перевозчика','Полис страхования груза','Заявление на страхование','Уведомление о страховом случае','Акт повреждения груза','Заявление на выплату'],
  legal:['Акт простоя','Акт срыва перевозки','Акт недостачи','Акт утраты','Акт повреждения','Претензия заказчику','Претензия перевозчику','Ответ на претензию','Требование об оплате','Досудебная претензия','Исковое заявление'],
  internal:['Регламент продаж','Регламент работы логиста','Регламент сопровождения перевозок','Регламент проверки контрагентов','Регламент страхования','Регламент действий при ДТП','Регламент действий при хищении','Регламент урегулирования претензий','Регламент финансового контроля','Политика кредитных лимитов','Политика обработки персональных данных','Регламент документооборота'],
  international:['CMR','Commercial Invoice','Packing List','Таможенные документы','Международные разрешения','Сертификаты происхождения','Международные страховые полисы'],
};
const documentCategories={contracts:'Договорные',commercial:'Коммерческие',transport:'Транспортные',accounting:'Бухгалтерские',insurance:'Страховые',legal:'Юридические',internal:'Регламенты',international:'Международные'};
export const channelNames={
  paid:['Яндекс Директ','Яндекс Бизнес','Авито','VK Реклама','Telegram Ads','Публикации в Telegram','Отраслевые сообщества','Порталы и каталоги','Продвижение на площадках','Ретаргетинг'],
  organic:['SEO','Органический трафик','Яндекс Карты','2ГИС','Telegram','ВКонтакте','Дзен','Контент-маркетинг','Отраслевые публикации','Рекомендации'],
  direct:['Холодные звонки','Прямые обращения','Электронные рассылки','Производители','Дистрибьюторы','Торговые сети','Строительные компании','Импортёры','Тендеры','Закупки','Выставки','Партнёрские программы'],
  marketplace:['АТИ.СУ','Электронные транспортные площадки','Грузовые биржи','Сообщества грузовладельцев'],
};
type FieldType='text'|'textarea'|'money'|'decimal'|'count'|'date'|'time'|'url'|'email'|'select'|'contact'|'checklist'|'reference';
export type Field={key:string;label:string;type:FieldType;required?:boolean;options?:Record<string,string>;target?:string;section?:string};
const f=(key:string,label:string,type:FieldType='text',required=false,options?:Record<string,string>):Field=>({key,label,type,required,options});
const ref=(key:string,label:string,target:string,required=false):Field=>({...f(key,label,'reference',required),target});
const at=(section:string,fields:Field[])=>fields.map(item=>({...item,section}));
const lifecycle={new:'Новая',active:'В работе',done:'Завершена',closed:'Закрыта'};
const reviews={new:'Не проверен',active:'На проверке',approved:'Допущен',restricted:'Допущен с ограничениями',repeat:'Повторная проверка',blocked:'Заблокирован',blacklisted:'Чёрный список'};
const yesNo={yes:'Да',no:'Нет'};
const contractTerms=[
  f('tax_mode','Налоговый режим','select',false,{usn_income:'УСН «Доходы»',usn_margin:'УСН «Доходы минус расходы»',osno:'ОСНО',other:'Иной'}),
  f('vat_terms','Условия по НДС'),f('payment_terms','Условия оплаты'),f('credit_limit','Кредитный лимит, ₽','money'),
];
const amount=(key:string,label:string)=>f(key,label,'money');
export type Module={
  title:string;singular:string;access:string;statuses:Record<string,string>;fields:Field[];
  date?:string;deadline?:string;party?:boolean;order?:boolean;partyCaption?:string;sections?:Record<string,string>;
};

export const modules:Record<string,Module>={
  parties:{title:'Контрагенты',singular:'Контрагент',access:'sales',statuses:{active:'Действует',blocked:'Заблокирован',blacklisted:'Чёрный список'},fields:[
    f('role','Роль','select',true,{customer:'Заказчик',carrier:'Перевозчик',both:'Заказчик и перевозчик',partner:'Партнёр или подрядчик'}),
    f('inn','ИНН'),f('kpp','КПП'),f('ogrn','ОГРН'),f('legal_address','Юридический адрес'),f('actual_address','Фактический адрес'),
    f('contacts','Контактные лица','textarea'),f('phone','Телефон'),f('email','Электронная почта','email'),ref('channel_id','Источник привлечения','channels'),
    ...contractTerms,f('bank','Банковские реквизиты','textarea'),f('lanes','География'),f('cargo','Типы грузов'),f('vehicles','Типы транспорта'),
    f('ati','Профиль АТИ.СУ','url'),f('rating','Внутренний рейтинг','decimal'),f('note','Комментарии','textarea'),
  ]},
  drivers:{title:'Водители',singular:'Водитель',access:'drivers',statuses:{active:'Активен',blocked:'Заблокирован'},party:true,partyCaption:'Перевозчик',deadline:'Срок удостоверения',fields:[
    f('phone','Телефон'),f('licence','Водительское удостоверение'),f('licence_categories','Категории'),ref('vehicle_id','Закреплённый транспорт','vehicles'),f('note','Комментарии','textarea'),
  ]},
  vehicles:{title:'Транспорт',singular:'Транспортное средство',access:'logistics',statuses:{active:'Активен',blocked:'Заблокирован'},party:true,partyCaption:'Перевозчик',deadline:'Срок документов',fields:[
    f('plate','Госномер','text',true),f('vin','VIN'),f('body','Тип кузова'),f('capacity','Грузоподъёмность, т','decimal'),
    f('max_mass','Максимальная масса, т','decimal'),f('volume','Объём кузова, м³','decimal'),f('size','Габариты кузова'),f('sts','СТС'),
    f('owner','Собственник'),f('right_to_use','Основание использования'),f('trailer','Прицеп или полуприцеп'),f('eco','Экологический класс'),f('permits','Пропуска','textarea'),
  ]},
  orders:{title:'Заказы',singular:'Заказ',access:'orders',statuses:orderStages,party:true,partyCaption:'Заказчик',date:'Дата загрузки',deadline:'Плановая доставка',sections:orderTabs,fields:[
    ...at('general',[f('cargo','Груз','text',true),f('category','Категория груза'),f('weight','Вес, кг','decimal'),f('size','Габариты'),f('volume','Объём, м³','decimal'),f('packages','Грузовые места','count'),f('conditions','Особые условия','textarea'),f('note','Комментарий','textarea')]),
    ...at('route',[f('origin','Место загрузки','text',true),f('destination','Место разгрузки','text',true),f('midpoints','Промежуточные точки','textarea'),f('loaded_at','Время загрузки','time'),f('delivered_on','Фактическая доставка','date'),f('distance','Расстояние по ручному расчёту, км','decimal'),f('location','Последнее подтверждённое местоположение'),f('restrictions','Ограничения, пропуска и разрешения','textarea')]),
    ...at('participants',[ref('carrier_id','Перевозчик','parties'),ref('driver_id','Водитель','drivers'),ref('vehicle_id','Транспорт','vehicles'),ref('backup_carrier_id','Резервный перевозчик','parties'),f('logistician','Логист','contact')]),
    ...at('finance',[f('model','Договорная модель','select',true,orderModels),amount('turnover','Стоимость для заказчика, ₽'),amount('carrier_cost','Стоимость перевозчика, ₽'),amount('fee','Вознаграждение экспедитора, ₽'),amount('reimbursed','Возмещаемые расходы, ₽'),amount('insurance_cost','Расходы на страхование, ₽'),amount('other_cost','Дополнительные расходы, ₽'),amount('own_revenue','Собственная выручка по учёту, ₽'),amount('own_cost','Себестоимость по учёту, ₽'),amount('vat_out','Исходящий НДС, ₽'),amount('vat_in','Входящий НДС, ₽'),amount('tax_base','Утверждённая налоговая база, ₽'),amount('estimated_tax','Расчётная налоговая нагрузка, ₽'),amount('plan_profit','Плановая прибыль, ₽'),f('terms','Условия оплаты')]),
    ...at('insurance',[ref('policy_id','Полис','policies'),amount('cargo_value','Страховая стоимость груза, ₽'),f('coverage_checked','Условия полиса проверены','select',false,yesNo)]),
  ]},
  events:{title:'Логистические события',singular:'Событие',access:'logistics',statuses:{planned:'Запланировано',done:'Зафиксировано',cancelled:'Отменено'},order:true,date:'Дата события',deadline:'Контрольный срок',fields:[
    f('event_type','Вид события','select',true,{checkpoint:'Контрольная точка',loading:'Погрузка',unloading:'Разгрузка',delay:'Задержка',idle:'Простой',delivery:'Доставка',restriction:'Ограничение',location:'Местоположение'}),
    f('time','Время','time'),f('location','Место'),f('length','Длительность, мин','count'),f('note','Подтверждение или комментарий','textarea'),f('file','Фото или подтверждение','url'),f('latitude','Широта','text'),f('longitude','Долгота','text'),
  ]},
  reviews:{title:'Проверки безопасности',singular:'Проверка',access:'security',statuses:reviews,party:true,order:true,date:'Дата проверки',deadline:'Повторная проверка',fields:[
    f('subject','Сторона','select',true,{carrier:'Перевозчик',customer:'Заказчик'}),f('checks','Обязательные проверки','checklist'),
    f('source','Источник'),f('proof','Подтверждение','url'),f('note','Результат и ограничения','textarea'),
  ]},
  incidents:{title:'Инциденты',singular:'Инцидент',access:'security',statuses:lifecycle,party:true,order:true,date:'Дата инцидента',deadline:'Срок реакции',fields:[
    f('severity','Уровень','select',true,{info:'Информационный',normal:'Обычный',high:'Важный',critical:'Критический'}),
    amount('loss','Потенциальный убыток, ₽'),f('note','Описание','textarea',true),f('proof','Материалы','url'),
  ]},
  exceptions:{title:'Согласования исключений',singular:'Исключение',access:'security',statuses:{new:'На согласовании',approved:'Согласовано',closed:'Отозвано'},order:true,party:true,date:'Действует с',deadline:'Действует до',fields:[
    f('subject','Сторона','select',true,{carrier:'Перевозчик',customer:'Заказчик'}),f('authority','Правовое и договорное основание','textarea',true),
    f('insurance_proof','Подтверждение условий страхования','url',true),f('note','Допустимые ограничения','textarea',true),
  ]},
  policies:{title:'Страховые полисы',singular:'Полис',access:'insurance',statuses:{new:'На проверке',approved:'Проверен',closed:'Завершён'},party:true,order:true,date:'Начало действия',deadline:'Окончание действия',fields:[
    f('type','Вид','select',true,{forwarder:'Ответственность экспедитора',carrier:'Ответственность перевозчика',cargo:'Страхование груза'}),
    f('insurer','Страховщик','text',true),f('number','Номер полиса','text',true),f('insured','Страхователь'),f('beneficiary','Выгодоприобретатель'),
    amount('price','Стоимость, ₽'),amount('limit','Лимит на один случай, ₽'),amount('total_limit','Совокупный лимит, ₽'),amount('deductible','Франшиза, ₽'),
    f('territory','Территория'),f('categories','Категории грузов через запятую'),f('risks','Риски и исключения','textarea'),f('fraud','Покрытие мошенничества','select',false,yesNo),
    f('subcontract','Покрытие привлечённых перевозчиков','select',false,yesNo),f('parking','Хранение и стоянки','textarea'),
    f('notice','Уведомление страховщика','textarea'),f('rate','Тариф, %','decimal'),f('file','Подписанный полис','url'),
  ]},
  claims:{title:'Страховые случаи',singular:'Страховой случай',access:'insurance',statuses:lifecycle,party:true,order:true,date:'Дата происшествия',deadline:'Срок рассмотрения',fields:[
    ref('policy_id','Полис','policies',true),f('event','Вид происшествия'),f('notified_on','Дата уведомления','date'),f('parties','Ответственные стороны'),
    amount('damage','Размер ущерба, ₽'),amount('claimed','Заявлено, ₽'),amount('approved','Согласовано, ₽'),amount('paid','Фактически выплачено, ₽'),f('note','Обстоятельства','textarea'),f('file','Документы и фото','url'),
  ]},
  ledger:{title:'Доходы, расходы и платежи',singular:'Финансовая запись',access:'finance',statuses:{plan:'План',approved:'Согласовано',paid:'Проведено',cancelled:'Отменено'},party:true,order:true,date:'Дата операции',deadline:'Срок платежа',fields:[
    f('category','Категория','select',true,{receipt:'Поступление от заказчика',payable:'Оплата перевозчику',revenue:'Собственная выручка',cost:'Себестоимость',transit:'Транзитные средства',reimbursed:'Возмещаемые расходы',insurance:'Страхование',sales:'Коммерческие расходы',management:'Управленческие расходы',salary:'ФОП',depreciation:'Амортизация',interest:'Проценты',tax:'Налоги',reserve:'Резерв',penalty:'Штраф компании'}),
    f('direction','Денежный поток','select',true,{in:'Приток',out:'Отток',none:'Без движения денег'}),f('amount','Сумма, ₽','money',true),amount('vat','НДС, ₽'),
    f('paid_on','Фактическая оплата','date'),f('note','Основание и комментарий','textarea'),
  ]},
  documents:{title:'Документооборот',singular:'Документ или шаблон',access:'documents',statuses:{draft:'Черновик',active:'Действует',signed:'Подписан',obsolete:'Устарел'},party:true,order:true,date:'Дата документа',deadline:'Срок предоставления',fields:[
    f('category','Категория','select',true,documentCategories),f('type','Вид документа','text',true),f('template','Шаблон','select',true,yesNo),
    f('version','Версия'),f('purpose','Назначение','textarea'),f('url','Ссылка для открытия','url'),f('download','Прямая ссылка на файл','url'),
    f('model','Обязателен для договорной модели','select',false,orderModels),f('notes','Комментарии','textarea'),
  ]},
  legal:{title:'Юридический отдел',singular:'Юридическая запись',access:'legal',statuses:lifecycle,party:true,order:true,date:'Дата дела или нарушения',deadline:'Процессуальный срок',fields:[
    f('category','Вид','select',true,{claim:'Претензия',fine:'Штраф',court:'Судебное дело',collection:'Взыскание',contract:'Договорная работа',task:'Задача',risk:'Риск'}),
    f('number','Внешний номер'),f('authority','Орган'),f('liable','Ответственная сторона','select',false,{company:'Фортрейс',carrier:'Сторонний перевозчик',other:'Другая сторона'}),
    ref('vehicle_id','Транспорт','vehicles'),f('basis','Правовое основание'),f('appeal_by','Срок обжалования','date'),f('payment_by','Срок оплаты','date'),
    f('appeal_status','Статус обжалования'),f('payment_status','Статус оплаты'),f('recovery','Возможность договорного взыскания','textarea'),
    amount('claim','Сумма требований или штрафа, ₽'),amount('loss','Потенциальный убыток, ₽'),amount('recovered','Фактически взыскано, ₽'),
    f('note','Обстоятельства','textarea'),f('result','Результат','textarea'),f('file','Документы','url'),
  ]},
  channels:{title:'Каналы привлечения',singular:'Канал',access:'marketing',statuses:{active:'Активен',closed:'Отключён'},fields:[
    f('category','Группа','select',true,{paid:'Платные',organic:'Органические',direct:'Прямые B2B-продажи',marketplace:'Логистические площадки'}),
    f('audience','Аудитория','select',true,{customers:'Грузовладельцы',carriers:'Перевозчики',both:'Обе аудитории'}),f('note','Комментарий','textarea'),
  ]},
  campaigns:{title:'Маркетинговые кампании',singular:'Кампания',access:'marketing',statuses:lifecycle,date:'Начало',deadline:'Окончание',fields:[
    ref('channel_id','Канал','channels',true),f('goal','Цель'),f('audience','Аудитория'),f('geography','География'),
    amount('budget','Плановый бюджет, ₽'),amount('spend','Расходы, ₽'),f('impressions','Показы','count'),f('clicks','Клики','count'),f('visits','Сеансы сайта','count'),
    f('leads','Лиды','count'),f('qualified','Квалифицированные лиды','count'),f('offers','Предложения','count'),f('customers','Новые клиенты','count'),
    f('orders','Заказы','count'),f('repeats','Повторные заказы','count'),amount('revenue','Собственная выручка, ₽'),amount('gross','Валовая прибыль, ₽'),f('utm','UTM-метки'),f('media','Медиаплан и контент-план','textarea'),
  ]},
  tasks:{title:'Задачи и коммуникации',singular:'Задача',access:'tasks',statuses:lifecycle,party:true,order:true,date:'Дата события',deadline:'Срок исполнения',fields:[
    f('category','Вид','select',true,{task:'Задача',call:'Звонок',meeting:'Встреча',email:'Письмо',marketing:'Маркетинг',legal:'Юридическая задача'}),
    f('priority','Приоритет','select',true,{info:'Информационный',normal:'Обычный',high:'Важный',critical:'Критический'}),f('note','Описание','textarea'),f('url','Материалы','url'),
  ]},
  settings:{title:'Настройки компании',singular:'Настройка',access:'settings',statuses:{active:'Действует',closed:'Отключена'},date:'Действует с',deadline:'Действует до',fields:[
    f('category','Вид','select',true,{company:'Реквизиты компании',tax:'Налоги и НДС',margin:'Маржинальность',credit:'Кредитные ограничения',insurance:'Страховые ограничения',cargo:'Категории грузов',review:'Период повторных проверок',document:'Обязательные документы',resource:'Ресурсы проверки',registry:'Реестр экспедиторов',kpi:'Плановые показатели',integration:'Интеграции',notification:'Уведомления'}),
    f('value','Значение'),f('threshold','Порог, число','decimal'),f('rule','Описание или правило','textarea'),f('url','Ссылка','url'),
  ]},
};
