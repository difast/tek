const env = process.env;
const productionOrigin = 'https://fortreis.ru';
const siteUrl = env.SITE_URL ? new URL(env.SITE_URL) : undefined;
export const company = {
  name: 'Фортрейс',
  legalName: env.COMPANY_LEGAL_NAME?.trim() || 'ООО «ОДИН НА ОДИН»',
  inn: env.COMPANY_INN?.trim() || '9734021554',
  ogrn: env.COMPANY_OGRN?.trim() || '1257700576242',
  kpp: env.COMPANY_KPP?.trim() || '773401001',
  address: env.COMPANY_LEGAL_ADDRESS?.trim() || '123592, г. Москва, ул. Маршала Катукова, д. 22, к. 1',
  phone: env.COMPANY_PHONE?.trim() || '+7 (495) 741-94-01',
  email: env.COMPANY_EMAIL?.trim() || 'info@fortreis.ru',
  okpo: env.COMPANY_OKPO?.trim() || '85052027',
  registry: env.COMPANY_FORWARDER_REGISTRY,
  office: env.COMPANY_OFFICE_ADDRESS,
  region: 'Россия',
};
export const site = {
  url: siteUrl,
  indexable: Boolean(siteUrl && env.SITE_INDEXING_DISABLED !== 'true'
    && (siteUrl.origin === productionOrigin || env.SITE_INDEXABLE === 'true')),
  legalApproved: env.LEGAL_APPROVED === 'true',
};
export const nav = [
  ['/uslugi','Услуги'], ['/otrasli','Отрасли'], ['/transport','Транспорт'],
  ['/geografiya','География'], ['/zakazchikam','Заказчикам'], ['/perevozchikam','Перевозчикам'],
  ['/o-kompanii','О компании'], ['/press-center','Пресс-центр'], ['/kontakty','Контакты'],
] as const;
export const legal = [
  ['/privacy','Политика обработки персональных данных'], ['/consent','Согласие на обработку данных'], ['/cookies','Политика cookie'],
] as const;
