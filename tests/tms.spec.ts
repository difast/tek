import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { onlyOwn, type Principal } from '../src/lib/tms/access';
import { carrierChecks, customerChecks } from '../src/lib/tms/catalog';

test('TMS preserves ownership limits when combining unrelated roles',()=>{
  const employee:Principal={id:randomUUID(),email:'employee@example.test',name:'Сотрудник',roles:['sales','marketing']};
  expect(onlyOwn(employee,'orders')).toBe(true);
  expect(onlyOwn(employee,'sales')).toBe(true);
  expect(onlyOwn({...employee,roles:['sales','sales_head']},'orders')).toBe(false);
});

test('TMS preserves the incoming lead and enforces transport clearance',async({page,request})=>{
  const database=process.env.FORTRACE_TEST_DATABASE_URL;
  test.skip(!database,'Requires an isolated PostgreSQL test database');
  test.setTimeout(70_000);
  const id=randomUUID();
  const suffix=id.slice(0,7);
  const client=new pg.Client({connectionString:database});
  await client.connect();
  try {
    const created=await request.post('/api/leads',{
      headers:{origin:'http://127.0.0.1:3101','x-test-client-ip':'192.0.2.210'},
      data:{kind:'quote',format:'compact',origin:'Москва',destination:'Ярославль',phone:'+7 900 123-45-67',source:'/',website:'',consent:'yes',submissionId:id},
    });
    expect(created.status()).toBe(201);
    await page.goto('/crm/login');
    await page.getByLabel('Электронная почта').fill('operator@example.test');
    await page.getByLabel('Пароль').fill('isolated-fixture-crm-password-2026');
    await page.getByRole('button',{name:'Войти'}).click();
    await expect(page).toHaveURL(/\/crm$/);
    await page.goto('/crm/dashboard');
    await expect(page.getByRole('heading',{name:'Панель управления'})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Движение денег и план'})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Сравнение с предыдущим периодом'})).toBeVisible();
    await page.goto('/crm/workspace/parties/new?role=customer');
    await page.getByLabel('Название').fill('Испытательный заказчик '+suffix);
    await page.getByLabel('ИНН',{exact:true}).fill(String(BigInt('0x'+suffix)).padStart(10,'0'));
    await page.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Изменения сохранены');
    const customer=page.url().match(/\/parties\/([a-f0-9-]+)\?/)![1];

    await page.goto('/crm/'+id);
    const pipeline=page.locator('form').filter({has:page.getByRole('heading',{name:'Воронка продаж'})});
    await pipeline.getByLabel('Клиент').selectOption(customer);
    await pipeline.getByLabel('Этап').selectOption('offer');
    await pipeline.getByRole('button',{name:'Сохранить этап'}).click();
    await expect(page).toHaveURL(/pipeline=1/);
    await page.getByRole('link',{name:'Создать заказ'}).click();
    await expect(page.getByLabel('Место загрузки')).toHaveValue('Москва');
    await page.locator('input[name=cargo]').fill('Коробки');
    await page.getByLabel('Категория груза').fill('Упаковка');
    await page.getByLabel('Договорная модель').selectOption('service');
    await page.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Изменения сохранены');
    const order=page.url().match(/\/orders\/([a-f0-9-]+)\?/)![1];
    const snapshot=await client.query('SELECT lead_id,party_id FROM fortrace_tms_records WHERE id=$1',[order]);
    expect(snapshot.rows[0]).toEqual({lead_id:id,party_id:customer});
    const lead=await client.query('SELECT payload FROM fortrace_leads WHERE id=$1',[id]);
    expect(lead.rows[0].payload.values.destination).toBe('Ярославль');

    const form=page.locator('.tms-form');
    await form.getByLabel('Статус').selectOption('confirmed');
    await form.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect(page.locator('.tms-alert')).toContainText('Назначьте допущенных');
    const carrier=randomUUID(), driver=randomUUID(), vehicle=randomUUID(), policy=randomUUID();
    for(const [record,kind,title,status,data,party] of [
      [carrier,'parties','Испытательный перевозчик '+suffix,'active',{role:'carrier'},null],
      [driver,'drivers','Испытательный водитель '+suffix,'active',{},carrier],
      [vehicle,'vehicles','Испытательный транспорт '+suffix,'active',{plate:'TEST'},carrier],
      [policy,'policies','Испытательный полис '+suffix,'approved',{type:'cargo',categories:'Упаковка',limit:'100000.00',total_limit:'100000.00'},null],
      [randomUUID(),'reviews','Проверка клиента '+suffix,'approved',{subject:'customer',checks:customerChecks.map(([key])=>key).join(',')},customer],
      [randomUUID(),'reviews','Проверка перевозчика '+suffix,'approved',{subject:'carrier',checks:carrierChecks.map(([key])=>key).join(',')},carrier],
    ]) await client.query("INSERT INTO fortrace_tms_records(id,kind,title,status,data,party_id,day,deadline) VALUES($1,$2,$3,$4,$5,$6,'2026-01-01','2028-12-31')",[record,kind,title,status,JSON.stringify(data),party]);
    await page.reload();
    await form.getByLabel('Дата загрузки').fill('2027-01-08');
    await form.getByLabel('Плановая доставка').fill('2027-01-10');
    await form.getByLabel('Статус').selectOption('confirmed');
    await form.getByLabel('Перевозчик',{exact:true}).selectOption(carrier);
    await form.getByLabel('Водитель',{exact:true}).selectOption(driver);
    await form.getByLabel('Транспорт',{exact:true}).selectOption(vehicle);
    await form.getByLabel('Полис',{exact:true}).selectOption(policy);
    await form.getByLabel('Страховая стоимость груза').fill('30000');
    await form.getByLabel('Условия полиса проверены').selectOption('yes');
    await form.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Изменения сохранены');
    const state=await client.query('SELECT status FROM fortrace_tms_records WHERE id=$1',[order]);
    expect(state.rows[0].status).toBe('confirmed');
    await expect(page.getByText('Подтвердить подачу машины')).toBeVisible();
    await expect(page.getByRole('heading',{name:'История изменений'})).toBeVisible();

    const exported=await page.request.get('/crm/workspace/orders/export');
    expect(exported.ok()).toBeTruthy();
    expect(await exported.text()).toContain('Москва → Ярославль');
    const unauthorized=await request.get('/crm/workspace/orders/export');
    expect(unauthorized.status()).toBe(401);
  } finally { await client.end(); }
});

test('TMS staff roles restrict finance while preserving marketing',async({page,browser})=>{
  test.skip(!process.env.FORTRACE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
  const email=`marketing-${randomUUID().slice(0,8)}@example.test`;
  await page.goto('/crm/login');
  await page.getByLabel('Электронная почта').fill('operator@example.test');
  await page.getByLabel('Пароль').fill('isolated-fixture-crm-password-2026');
  await page.getByRole('button',{name:'Войти'}).click();
  await expect(page).toHaveURL(/\/crm$/);
  await page.goto('/crm/workspace/staff');
  await page.getByLabel('Имя').fill('Испытательный маркетолог');
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль от 16 символов').fill('fixture-tms-password-2026');
  await page.getByLabel('Маркетолог',{exact:true}).check();
  await page.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Изменения сохранены');
  const context=await browser.newContext({viewport:{width:390,height:844}});
  try{
    const market=await context.newPage();
    await market.goto('http://127.0.0.1:3101/crm/login');
    await market.getByLabel('Электронная почта').fill(email);
    await market.getByLabel('Пароль').fill('fixture-tms-password-2026');
    await market.getByRole('button',{name:'Войти'}).click();
    await expect(market).toHaveURL(/\/crm\/dashboard$/);
    const menu=market.getByRole('button',{name:'Меню',exact:true});
    await menu.click();
    await expect(market.getByRole('button',{name:'Закрыть меню'})).toBeFocused();
    await market.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute('aria-expanded','false');
    await menu.click();
    await market.locator('#tms-navigation').getByRole('link',{name:'Маркетинг'}).click();
    await expect(market.getByRole('heading',{name:'Маркетинговые кампании'})).toBeVisible();
    expect(await market.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect((await market.request.get('http://127.0.0.1:3101/crm/workspace/ledger/export')).status()).toBe(403);
    await expect(market.getByRole('link',{name:'Финансы',exact:true})).toHaveCount(0);
  }finally{await context.close();}
});

test('TMS imports counterparties and serves protected attachments and Excel',async({page,request})=>{
  test.skip(!process.env.FORTRACE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
  const suffix=randomUUID().slice(0,7);
  const inn=String(BigInt('0x'+suffix)).padStart(10,'0');
  await page.goto('/crm/login');
  await page.getByLabel('Электронная почта').fill('operator@example.test');
  await page.getByLabel('Пароль').fill('isolated-fixture-crm-password-2026');
  await page.getByRole('button',{name:'Войти'}).click();
  await expect(page).toHaveURL(/\/crm$/);
  const csv={name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from(`name;role;inn\n"Партнёр ${suffix}";partner;${inn}\n`)};
  await page.goto('/crm/workspace/parties/import');
  await page.getByLabel('Файл CSV').setInputFiles(csv);
  await page.getByRole('button',{name:'Проверить файл'}).click();
  await expect(page.getByRole('status')).toContainText('Проверено строк: 1');
  await page.getByLabel('Файл CSV').setInputFiles(csv);
  await page.getByRole('button',{name:'Импортировать'}).click();
  await expect(page.getByRole('status')).toContainText('Добавлено: 1');
  await page.getByLabel('Файл CSV').setInputFiles(csv);
  await page.getByRole('button',{name:'Импортировать'}).click();
  await expect(page.getByRole('status')).toContainText('Пропущено: 1');
  await page.goto('/crm/workspace/parties?q='+inn);
  await page.getByRole('link',{name:'Партнёр '+suffix}).click();
  const fixture=Buffer.from('%PDF-1.4\n%%EOF\n');
  await page.getByLabel('Файл до 2 МБ').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:fixture});
  await page.getByRole('button',{name:'Прикрепить'}).click();
  const attachment=page.getByRole('link',{name:'fixture.pdf'});
  await expect(attachment).toBeVisible();
  const href=(await attachment.getAttribute('href'))!;
  const saved=await page.request.get(href);
  expect(saved.status()).toBe(200);
  expect(await saved.body()).toEqual(fixture);
  expect((await request.get(href)).status()).toBe(401);
  await page.goto('/crm/workspace/ledger/new');
  await page.getByLabel('Название').fill('Платёж '+suffix);
  await page.getByLabel('Дата операции').fill('2027-01-08');
  await page.getByLabel('Срок платежа').fill('2027-01-10');
  await page.getByLabel('Категория').selectOption('receipt');
  await page.getByLabel('Денежный поток').selectOption('in');
  await page.getByLabel('Сумма, ₽').fill('781.50');
  await page.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Изменения сохранены');
  await page.goto('/crm/workspace/finance?tab=ledger&mode=calendar&from=2027-01-10&to=2027-01-10');
  await expect(page.getByRole('link',{name:'Платёж '+suffix})).toBeVisible();
  const exportLink=(await page.getByRole('link',{name:'Скачать CSV'}).getAttribute('href'))!;
  expect(await (await page.request.get(exportLink)).text()).toContain('Платёж '+suffix);
  const file=await page.request.get('/crm/workspace/finance/report');
  expect(file.status()).toBe(200);
  expect(file.headers()['content-type']).toContain('spreadsheetml');
  const {unzipSync,strFromU8}=await import('fflate');
  expect(strFromU8(unzipSync(new Uint8Array(await file.body()))['xl/worksheets/sheet1.xml'])).toContain('Чистая прибыль');
});
