import { redirect } from 'next/navigation';
import { crmAuthenticated, crmReady } from '@/lib/crm';
import { login } from '../actions';

const errors:Record<string,string>={
  invalid:'Проверьте электронную почту и пароль.',
  limited:'Слишком много попыток входа. Повторите через 15 минут.',
  unavailable:'Вход временно недоступен.',
};

export default async function Login({searchParams}:{searchParams:Promise<{error?:string}>}) {
  if(await crmAuthenticated()) redirect('/crm');
  const {error}=await searchParams;
  const ready=crmReady();
  return <section className="crm-login">
    <h1>Вход в CRM</h1>
    {ready?<form action={login}>
      <label>Электронная почта<input type="email" autoComplete="username" name="login" required maxLength={254}/></label>
      <label>Пароль<input type="password" autoComplete="current-password" name="password" required maxLength={512}/></label>
      {error && Object.hasOwn(errors,error) && <p className="crm-error" role="alert">{errors[error]}</p>}
      <button className="button" type="submit">Войти</button>
    </form>:<p>CRM пока недоступна.</p>}
  </section>;
}
