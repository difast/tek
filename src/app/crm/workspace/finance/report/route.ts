import { crmPrincipal } from '@/lib/crm';
import { can } from '@/lib/tms/access';
import { financeReport, period } from '@/lib/tms/reporting';
import { uuid } from '@/lib/tms/validation';
import { strToU8, zipSync } from 'fflate';

const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pack='http://schemas.openxmlformats.org/package/2006/relationships';
const start='<?xml version="1.0" encoding="UTF-8"?>';
const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]!));
function decimal(cents:bigint) {
  const positive=cents<0n?-cents:cents;
  return (cents<0n?'-':'')+String(positive/100n)+'.'+String(positive%100n).padStart(2,'0');
}
export async function GET(request:Request) {
  const actor=await crmPrincipal();
  if(!actor) return new Response('Unauthorized',{status:401});
  if(!can(actor,'finance')) return new Response('Forbidden',{status:403});
  const params=new URL(request.url).searchParams;
  const value=(key:string)=>params.get(key)??undefined;
  const trustedId=(key:string)=>uuid.safeParse(value(key)).data??null;
  const range=period(value('period'),value('from'),value('to'));
  const report=await financeReport(range,{person:trustedId('person'),party:trustedId('party'),channel:null});
  const rows:[string,bigint|null][]=[
    [`P&L ${range.from} — ${range.to}`,null],['Выручка',report.revenue],['Себестоимость',report.cost],['Валовая прибыль',report.gross],
    ['Коммерческие расходы',report.sales],['Управленческие расходы',report.management],['ФОП',report.salary],['EBITDA',report.ebitda],
    ['Амортизация',report.depreciation],['EBIT',report.ebit],['Проценты',report.interest],['Штрафы компании',report.penalty],
    ['EBT',report.ebt],['Налоги',report.tax],['Чистая прибыль',report.net],['План выручки',report.plannedRevenue],
    ['План себестоимости',report.plannedCost],['Поступления',report.cashIn],['Выплаты',report.cashOut],
  ];
  const xml=rows.map(([name,amount],index)=>{
    const row=index+1;
    return `<row r="${row}"><c r="A${row}" t="inlineStr"><is><t>${escape(name)}</t></is></c>${amount===null?'':`<c r="B${row}"><v>${decimal(amount)}</v></c>`}</row>`;
  }).join('');
  const archive=zipSync({
    '[Content_Types].xml':strToU8(start+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    '_rels/.rels':strToU8(start+`<Relationships xmlns="${pack}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml':strToU8(start+`<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Управленческий P&amp;L" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    'xl/_rels/workbook.xml.rels':strToU8(start+`<Relationships xmlns="${pack}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
    'xl/worksheets/sheet1.xml':strToU8(start+`<worksheet xmlns="${main}"><cols><col min="1" max="1" width="43" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/></cols><sheetData>${xml}</sheetData></worksheet>`),
  });
  return new Response(new Uint8Array(archive),{headers:{
    'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="fortreis-pnl.xlsx"','Cache-Control':'private, no-store',
  }});
}
