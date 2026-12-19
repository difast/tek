import Link from 'next/link';
import { notFound } from 'next/navigation';
import { mayWrite } from '@/lib/tms/access';
import { requireCrm } from '@/lib/crm';
import { countString } from '@/lib/tms/import';
import { PageTitle } from '../../ui';
import { runImport } from './actions';

export default async function ImportPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  if(!mayWrite(await requireCrm('sales'),'parties')) notFound();
  const result=await searchParams;
  return <><Link href="/crm/workspace/parties">← Контрагенты</Link>
    <PageTitle title="Импорт контрагентов" caption="CSV в UTF-8 с разделителем «точка с запятой». До 500 строк за загрузку."/>
    <section className="tms-panel"><h2>Формат файла</h2><p><code>name;role;inn;kpp;ogrn;phone;email;legal_address;actual_address;contacts</code></p>
      <p>Обязательны название, роль и ИНН. Допустимые роли: customer, carrier, both, partner. Совпадения по ИНН пропускаются.</p></section>
    <form className="tms-form" action={runImport}>
      <label>Файл CSV<input type="file" name="file" accept=".csv,text/csv" required/></label>
      {result.error&&<p className="tms-feedback tms-alert" role="alert">{result.error==='csv'?`Проверьте формат CSV${countString.safeParse(result.line).success?', строка '+result.line:''}.`:result.error==='file'?'Выберите файл до 128 КБ.':'Сохранение не выполнено.'}</p>}
      {countString.safeParse(result.checked).success&&<p className="tms-feedback" role="status">Проверено строк: {result.checked}. Выберите файл для импорта.</p>}
      {countString.safeParse(result.inserted).success&&countString.safeParse(result.skipped).success&&<p className="tms-feedback" role="status">Добавлено: {result.inserted}. Пропущено: {result.skipped}.</p>}
      <div className="tms-actions"><button className="button outline" name="mode" value="check" type="submit">Проверить файл</button>
      <button className="button" name="mode" value="insert" type="submit">Импортировать</button></div>
    </form>
  </>;
}
