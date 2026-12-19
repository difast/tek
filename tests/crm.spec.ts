import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('CRM protects leads and manages a PostgreSQL submission',async({page,request})=>{
  test.skip(!process.env.FORTRACE_TEST_DATABASE_URL,'Requires a separate PostgreSQL test database');
  const id=randomUUID();
  const created=await request.post('/api/leads',{
    headers:{origin:'http://127.0.0.1:3101','x-test-client-ip':'192.0.2.206'},
    data:{kind:'quote',format:'compact',origin:'Москва',destination:'Тверь',phone:'+7 900 123-45-67',
      source:'/',website:'',consent:'yes',submissionId:id},
  });
  expect(created.status()).toBe(201);
  const denied=await request.get(`/crm/${id}`,{maxRedirects:0});
  expect(denied.status()).toBe(307);
  expect(denied.headers().location).toBe('/crm/login');
  expect(await denied.text()).not.toContain('+7 900 123-45-67');

  await page.goto('/crm/login');
  await page.getByLabel('Электронная почта').fill('operator@example.test');
  await page.getByLabel('Пароль').fill('incorrect');
  await page.getByRole('button',{name:'Войти'}).click();
  await expect(page.locator('.crm').getByRole('alert')).toContainText('Проверьте электронную почту и пароль');
  await page.getByLabel('Электронная почта').fill('operator@example.test');
  await page.getByLabel('Пароль').fill('isolated-fixture-crm-password-2026');
  await page.getByRole('button',{name:'Войти'}).click();
  await expect(page).toHaveURL(/\/crm$/);
  const [cookie]=await page.context().cookies('http://127.0.0.1:3101/crm');
  expect(cookie).toMatchObject({name:'fortrace_crm_session',httpOnly:true,secure:true,sameSite:'Lax',path:'/crm'});
  await page.getByRole('searchbox',{name:'Поиск',exact:true}).fill(id);
  await page.locator('.crm-filters').getByRole('button',{name:'Найти',exact:true}).click();
  await expect(page.getByRole('table')).toContainText('Москва → Тверь');
  await page.getByRole('link',{name:'Расчёт перевозки'}).click();
  await expect(page).toHaveURL(new RegExp('/crm/'+id+'$'));
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('+7 900 123-45-67')).toBeVisible();
  await page.getByLabel('Статус').selectOption('active');
  await page.getByLabel('Внутренняя заметка').fill('Перезвонить после расчёта');
  await page.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Изменения сохранены');
  await page.reload();
  await expect(page.getByLabel('Статус')).toHaveValue('active');
  await expect(page.getByLabel('Внутренняя заметка')).toHaveValue('Перезвонить после расчёта');
  const newId=randomUUID();
  const destination=`Тверь ${newId.slice(0,8)}`;
  await page.goto(`/crm?${new URLSearchParams({status:'new',q:destination})}`);
  await expect(page.getByText('Заявки не найдены.')).toBeVisible();
  const nextLead=await request.post('/api/leads',{
    headers:{origin:'http://127.0.0.1:3101','x-test-client-ip':'192.0.2.205'},
    data:{kind:'quote',format:'compact',origin:'Москва',destination,phone:'+7 900 123-45-67',
      source:'/',website:'',consent:'yes',submissionId:newId},
  });
  expect(nextLead.status()).toBe(201);
  await expect(page.getByRole('table')).toContainText(destination,{timeout:15000});
  await expect(page.getByRole('searchbox',{name:'Поиск',exact:true})).toHaveValue(destination);
  await expect(page.getByLabel('Статус')).toHaveValue('new');
  await page.getByRole('button',{name:'Выйти'}).click();
  await expect(page).toHaveURL(/\/crm\/login$/);
  await page.goto(`/crm/${id}`);
  await expect(page).toHaveURL(/\/crm\/login$/);
});
