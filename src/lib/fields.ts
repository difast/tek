export const transportOptions = ['Не определён','Фургон','Тентованный','Рефрижератор','Изотермический'];
export type LeadKind = 'quote' | 'commercial' | 'carrier';
export type Format = 'compact' | 'full';
export type Field = {name:string; title:string; type?:string; required?:boolean; hint?:string; wide?:boolean};
const identity:Field[] = [
  {name:'company',title:'Наименование организации или ИП',required:true},
  {name:'name',title:'Контактное лицо',required:true},
  {name:'phone',title:'Телефон',type:'tel',required:true,hint:'+7 (___) ___-__-__'},
  {name:'email',title:'Электронная почта',type:'email',required:true},
];
const route:Field[] = [
  {name:'origin',title:'Город отправления',required:true,hint:'Например, Москва'},
  {name:'destination',title:'Город назначения',required:true,hint:'Например, Казань'},
];
const details:Field[] = [
  {name:'cargo',title:'Наименование груза',required:true},
  {name:'weight',title:'Вес, кг',type:'number',required:true},
  {name:'volume',title:'Объём, м³',type:'number'},
  {name:'dimensions',title:'Габариты, Д × Ш × В',hint:'Укажите единицы измерения'},
  {name:'vehicle',title:'Требуемый тип транспорта',type:'select'},
  {name:'date',title:'Планируемая дата погрузки',type:'date'},
  {name:'conditions',title:'Особые условия перевозки',type:'textarea',wide:true},
];
const comment:Field = {name:'comment',title:'Комментарий',type:'textarea',wide:true};
const carrierProfile:Field[] = [
  identity[0],{name:'inn',title:'ИНН',required:true},{name:'region',title:'Регион',required:true},
  ...identity.slice(1),
];
const carrierVehicles:Field[] = [
  {name:'vehicle',title:'Тип транспорта',required:true},
  {name:'payload',title:'Грузоподъёмность, т',type:'number',required:true},
  {name:'fleet',title:'Количество транспортных средств',type:'number',required:true},
  {name:'lanes',title:'Основные направления работы',required:true,wide:true},comment,
];

export function getFieldGroups(kind:LeadKind, format:Format) {
  if(kind==='carrier') return [
    {title:'Перевозчик и контакты',fields:carrierProfile},
    {title:'Транспорт и направления',fields:carrierVehicles},
  ];
  if(format==='compact') return [{title:'',fields:[...route,identity[2]]}];
  return [
    {title:'Маршрут и груз',fields:[...route,...details]},
    {title:'Контактные данные',fields:[...identity,comment]},
  ];
}

export function getFields(kind:LeadKind, format:Format):Field[] {
  return getFieldGroups(kind,format).flatMap(group=>group.fields);
}
