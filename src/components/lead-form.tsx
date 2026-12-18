'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { getFields, transportOptions, type Format, type LeadKind } from '@/lib/fields';
import { attribution, track } from './analytics';

type Props = {id?:string; kind?:LeadKind; format?:Format; source:string; title?:string};
const goals = {quote:'quote_submit',commercial:'commercial_submit',carrier:'carrier_submit'};
const buttons = {quote:'Отправить запрос',commercial:'Запросить предложение',carrier:'Отправить заявку'};

export function LeadForm({id='quote-form',kind='quote',format='full',source,title}:Props) {
  const [status,setStatus]=useState('');
  const [pending,setPending]=useState(false);
  const started=useRef(false);
  const submission=useRef<{id:string;data:string} | undefined>(undefined);
  const error=useRef<HTMLParagraphElement>(null);
  const prefix=id+'-';
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(pending) return;
    setStatus('');
    setPending(true);
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(data.entries());
    const serialized = JSON.stringify(body);
    if(!submission.current || submission.current.data!==serialized) submission.current={id:globalThis.crypto.randomUUID(),data:serialized};
    try {
      const res = await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,kind,format,source,attribution:attribution(),submissionId:submission.current.id})});
      const result = await res.json();
      if(!res.ok) {
        setStatus(result.message || 'Не удалось отправить запрос. Повторите попытку.');
        requestAnimationFrame(()=>error.current?.focus());
        return;
      }
      track(goals[kind],{source});
      track('form_success',{kind,source});
      location.assign('/spasibo');
    } catch {
      setStatus('Соединение прервалось. Проверьте интернет и повторите отправку.');
      requestAnimationFrame(()=>error.current?.focus());
    } finally {
      setPending(false);
    }
  }
  return <form id={id} className={`lead-form ${format==='compact'?'compact-form':'full-form'}`} onSubmit={submit}
    onChange={() => { if(!started.current) {started.current=true;track('form_start',{kind,source});} }}>
    {title && <h2>{title}</h2>}
    {format==='full' && <p className="form-instruction">Поля со звёздочкой обязательны для заполнения.</p>}
    <div className="form-grid">
      {getFields(kind,format).map(field=><div key={field.name} className={field.wide?'field wide':'field'}>
        <label htmlFor={prefix+field.name}>{field.title}{field.required && ' *'}</label>
        {field.type==='select' ? <select id={prefix+field.name} name={field.name} defaultValue="">{['Выберите тип',...transportOptions].map((option,i)=><option key={option} value={i===0?'':option}>{option}</option>)}</select> :
         field.type==='textarea' ? <textarea id={prefix+field.name} name={field.name} rows={3} maxLength={1000}/> :
         <input id={prefix+field.name} name={field.name} type={field.type||'text'} required={field.required}
          autoComplete={{phone:'tel',email:'email',company:'organization',name:'name'}[field.name as 'phone'|'email'|'company'|'name']}
          inputMode={field.name==='inn'?'numeric':undefined} min={field.type==='number'?(field.name==='fleet'?1:0.01):undefined}
          step={field.type==='number'?(field.name==='fleet'?1:'any'):undefined}
          maxLength={field.name==='phone'?32:180} placeholder={field.hint}/>}
      </div>)}
      <div className="form-trap" aria-hidden="true"><label htmlFor={prefix+'website'}>Сайт организации</label><input id={prefix+'website'} name="website" tabIndex={-1} autoComplete="off" /></div>
      {format==='compact' && <button className="button" type="submit" disabled={pending}>{pending?'Отправляем…':buttons[kind]} <span className="arrow" aria-hidden/></button>}
    </div>
    <div className="form-bottom">
      <label className="check"><input name="consent" type="checkbox" value="yes" required/> <span>Я даю <Link href="/consent" target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</Link>.</span></label>
      {format==='compact' && <Link href="/raschet" className="fine-link">Расширенная заявка <span className="arrow" aria-hidden/></Link>}
    </div>
    {status && <p ref={error} tabIndex={-1} className="form-error" role="alert">{status}</p>}
    {format==='full' && <button className="button" type="submit" disabled={pending}>{pending?'Отправляем…':buttons[kind]} <span className="arrow" aria-hidden/></button>}
  </form>;
}
