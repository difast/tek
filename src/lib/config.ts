const env = process.env;
export const company = {
  name: 'Фортрейс',
  legalName: env.COMPANY_LEGAL_NAME,
  inn: env.COMPANY_INN,
  ogrn: env.COMPANY_OGRN,
  kpp: env.COMPANY_KPP,
  address: env.COMPANY_LEGAL_ADDRESS,
  phone: env.COMPANY_PHONE,
  email: env.COMPANY_EMAIL,
  registry: env.COMPANY_FORWARDER_REGISTRY,
  office: env.COMPANY_OFFICE_ADDRESS,
  region: 'Россия',
};
export const site = {
  url: env.SITE_URL ? new URL(env.SITE_URL) : undefined,
  indexable: env.SITE_INDEXABLE === 'true' && Boolean(env.SITE_URL && env.COMPANY_LEGAL_NAME && env.COMPANY_INN && env.COMPANY_OGRN && env.COMPANY_LEGAL_ADDRESS && env.COMPANY_EMAIL && env.LEGAL_APPROVED === 'true' && env.LEADS_ENABLED === 'true' && env.SMTP_HOST && env.SMTP_FROM && env.LEADS_NOTIFY_TO),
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
