'use client';

import { useRef, useState, type ChangeEvent } from 'react';

function isoDate(value:string) {
  const [day,month,year]=value.split('.');
  if(!day || !month || !year || year.length!==4 || year==='0000') return '';
  const iso=`${year}-${month}-${day}`;
  const parsed=new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(iso+'T') ? iso : '';
}

function dateText(digits:string) {
  return [digits.slice(0,2),digits.slice(2,4),digits.slice(4,8)].filter(Boolean).join('.');
}

const invalid='Введите существующую дату в формате ДД.ММ.ГГГГ.';

export function LeadDate({id,name}:{id:string;name:string}) {
  const [value,setValue]=useState('');
  const [showError,setShowError]=useState(false);
  const [fallback,setFallback]=useState(false);
  const manual=useRef<HTMLInputElement>(null);
  const native=useRef<HTMLInputElement>(null);
  const iso=isoDate(value);
  const hasError=showError && !!value && !iso;

  function update(text:string) {
    manual.current?.setCustomValidity(text && !isoDate(text)?invalid:'');
    setValue(text);
  }

  function change(event:ChangeEvent<HTMLInputElement>) {
    const input=event.currentTarget;
    const before=input.value;
    const caret=input.selectionStart??before.length;
    const pasted=/^\d{4}-\d{2}-\d{2}$/.test(before);
    const next=pasted?before.split('-').reverse().join('.'):dateText(before.replace(/\D/g,''));
    const count=before.slice(0,caret).replace(/\D/g,'').length;
    update(next);
    if(next!==before && caret<before.length && !pasted) {
      let position=0;
      let digits=0;
      while(position<next.length && digits<count) {
        if(next[position]!=='.') digits++;
        position++;
      }
      requestAnimationFrame(()=>{
        if(document.activeElement===input) input.setSelectionRange(position,position);
      });
    }
  }

  function openPicker() {
    const input=native.current;
    if(!input) return;
    if(typeof input.showPicker==='function') {
      try { input.showPicker(); return; }
      catch { /* The browser may require direct interaction with the date input. */ }
    }
    setFallback(true);
    requestAnimationFrame(()=>input.focus());
  }

  return <>
    <div className="lead-date">
      <input ref={manual} className="ym-disable-keys" id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="ДД.ММ.ГГГГ"
        aria-describedby={hasError?`${id}-error`:undefined} aria-invalid={hasError || undefined}
        value={value} onChange={change} onBlur={()=>setShowError(true)} onInvalid={()=>setShowError(true)}/>
      <button className="lead-date-button" type="button" onClick={openPicker} aria-label="Открыть календарь"
        aria-controls={`${id}-picker`}><span className="lead-calendar-icon" aria-hidden/></button>
      <input ref={native} type="date" id={`${id}-picker`} className={`ym-disable-keys ${fallback?'lead-date-fallback':'lead-date-native'}`}
        aria-label="Выбрать дату погрузки" tabIndex={fallback?0:-1} value={iso}
        onChange={event=>update(event.currentTarget.value.split('-').reverse().join('.'))}/>
      <input type="hidden" name={name} value={iso}/>
    </div>
    {hasError && <p id={`${id}-error`} className="field-error">{invalid}</p>}
  </>;
}
