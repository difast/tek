import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import axe from 'axe-core';
import pg from 'pg';
import { industries, publishedServices } from '../src/lib/content';
import { analyticsConsentKey, analyticsEnabled, metrikaId } from '../src/lib/analytics-config';
import { articles, sections } from '../src/lib/sections';

const paths=['/','/uslugi','/otrasli',...Object.keys(sections).map(s=>'/'+s),
  ...publishedServices().map(s=>'/uslugi/'+s.slug),...industries.map(i=>'/otrasli/'+i.slug),...articles.map(a=>'/press-center/'+a.slug)];
const origin='http://127.0.0.1:3101';

test('all pre-rendered pages return one H1 and unique metadata',async({request})=>{
  const titles=new Set<string>();
  const descriptions=new Set<string>();
  for(const path of paths){
    const result=await request.get(path);
    expect(result.status(),path).toBe(200);
    const html=await result.text();
    expect(html.match(/<h1(?:\s|>)/g),path).toHaveLength(1);
    const title=html.match(/<title>(.*?)<\/title>/)?.[1];
    const description=html.match(/<meta name="description" content="([^"]*)"/)?.[1];
    expect(title,path).toBeTruthy();
    expect(description,path).toBeTruthy();
    expect(titles.has(title!),path).toBeFalsy();
    expect(descriptions.has(description!),path).toBeFalsy();
    titles.add(title!);descriptions.add(description!);
    expect(html,path).not.toMatch(/Интегро|Волгоград|Планируемый операционный офис/i);
  }
  const robots=await request.get('/robots.txt');
  const result=await request.get('/sitemap.xml');
  if(process.env.FORTRACE_TEST_INDEXABLE==='true') {
    const siteOrigin=new URL(process.env.SITE_URL??'https://fortrace.example.test').origin;
    const robotsText=await robots.text();
    const sitemapText=await result.text();
    expect(robotsText).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
    expect(robotsText).toContain('Allow: /');
    expect(robotsText).toContain('Disallow: /crm');
    expect(robotsText).toContain('Disallow: /api/');
    expect(robotsText).not.toMatch(/^Disallow: \/$/m);
    const urls=[...sitemapText.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
    const expected=paths.filter(path=>sections[path.slice(1)]?.index!==false).map(path=>new URL(path,siteOrigin).href);
    expect(urls.sort()).toEqual(expected.sort());
    const page=await (await request.get('/uslugi/ftl')).text();
    expect(page).toContain(`<link rel="canonical" href="${siteOrigin}/uslugi/ftl"`);
    expect(page).toContain('content="index, follow"');
  } else {
    expect(await robots.text()).toContain('Disallow: /');
    expect(await result.text()).not.toContain('<loc>');
  }
  expect((await request.get('/never-a-real-page')).status()).toBe(404);
  expect((await request.get('/uslugi/nesushchestvuyushchaya-usluga')).status()).toBe(404);
});

test('previous standard catalog grows to eight services without overriding other selections',()=>{
  const legacy='mezhdugorodnie-perevozki,ftl,korporativnye-perevozki,srochnye-perevozki,promyshlennye-gruzy';
  expect(publishedServices(legacy).map(item=>item.slug)).toEqual([
    ...legacy.split(','),'stroitelnye-materialy','oborudovanie','refrizheratornye-perevozki',
  ]);
  expect(publishedServices('ftl').map(item=>item.slug)).toEqual(['ftl']);
  expect(publishedServices('')).toEqual([]);
});

test('custom 404 keeps the status and offers navigation on a narrow screen',async({page})=>{
  await page.setViewportSize({width:320,height:844});
  const response=await page.goto('/404');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading',{level:1,name:'Страница не найдена'})).toBeVisible();
  await expect(page.locator('main').getByRole('link',{name:'На главную'})).toHaveAttribute('href','/');
  await expect(page.locator('main').getByRole('link',{name:'Наши услуги'})).toHaveAttribute('href','/uslugi');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('responsive navigation, screenshots and accessibility',async({page})=>{
  for(const width of [360,390,768,1024,1440]){
    await page.setViewportSize({width,height:930});
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const expected=width<=590?'/media/hero-mobile.webp':'/media/hero.webp';
    await expect.poll(()=>page.locator('.hero-images img').evaluate(element=>{
      const img=element as HTMLImageElement;
      return img.currentSrc && img.naturalWidth ? new URL(img.currentSrc).searchParams.get('url') : null;
    })).toBe(expected);
  }
  for(const [name,path,width] of [
    ['home-desktop','/',1440],['home-mobile','/',390],['service-desktop','/uslugi/ftl',1440],
    ['quote-mobile','/raschet',390],['geography-desktop','/geografiya',1440],
  ] as const){
    await page.setViewportSize({width,height:930});
    await page.goto(path);
    await page.evaluate(async()=>{ await document.fonts.ready; for(const img of document.images) img.loading='eager'; });
    await page.waitForLoadState('networkidle');
    const failedImages=await page.evaluate(()=>[...document.images].filter(img=>!img.complete || !img.naturalWidth).map(img=>img.currentSrc));
    expect(failedImages,name).toEqual([]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.addScriptTag({content:axe.source});
    const violations=await page.evaluate(async()=>{
      // @ts-expect-error Axe is injected into the browser above.
      const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
      return result.violations.map(({id,nodes}:{id:string;nodes:{target:string[]}[]})=>({id,targets:nodes.map(n=>n.target)}));
    });
    expect(violations,name).toEqual([]);
    if(process.env.FORTRACE_CAPTURE==='true') await page.screenshot({path:`docs/screenshots/${name}.jpg`,type:'jpeg',quality:84,fullPage:true,animations:'disabled'});
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.locator('.mobile-menu summary').click();
  await page.getByRole('navigation',{name:'Мобильная навигация'}).getByRole('link',{name:'Перевозчикам'}).click();
  await expect(page).toHaveURL(/perevozchikam/);
  await expect(page.locator('.mobile-menu')).not.toHaveAttribute('open','');
  await page.getByRole('link',{name:'Стать партнёром'}).click();
  await expect(page.getByRole('heading',{name:'Заявка перевозчика'})).toBeVisible();
});

test('route maps use a single outline and fit mobile screens',async({page,request})=>{
  const response=await request.get('/brand/russia.svg');
  expect(response.ok()).toBe(true);
  const svg=await response.text();
  expect(svg).not.toMatch(/<pattern|data-region=|url\(#claimed\)/);
  for(const path of ['/','/geografiya']){
    for(const width of [320,390,600,768,1280]){
      await page.setViewportSize({width,height:844});
      await page.goto(path);
      const map=page.getByRole('figure',{name:'Карта направлений перевозок'});
      await map.scrollIntoViewIfNeeded();
      await expect(map.getByRole('img')).toHaveCount(1);
      await expect(map.getByText('Юго-западный фрагмент карты')).toHaveCount(0);
      await expect(map.getByText(/не является публичной офертой/)).toContainText('уточняйте у наших логистов');
      expect(await map.evaluate(figure=>{
        const map=figure.querySelector('.map')!;
        return map.scrollWidth<=map.clientWidth && figure.scrollWidth<=figure.clientWidth;
      }),`${path}, ${width}px`).toBe(true);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),`${path}, ${width}px`).toBeLessThanOrEqual(width);
    }
  }
});

function payload(){
  return {kind:'quote',format:'compact',origin:'Москва',destination:'Казань',phone:'+7 999 123-45-67',
    source:'/',website:'',consent:'yes',submissionId:randomUUID()};
}
const headers={origin,'x-test-client-ip':'192.0.2.15'};

test('quote form stores the request, redirects and sends an SMTP notification',async({page})=>{
  await page.goto('/');
  const form=page.locator('#quote-form');
  await form.getByLabel('Город отправления').fill('Москва');
  await form.getByLabel('Город назначения').fill('Казань');
  await form.getByLabel('Телефон').fill('+7 999 123-45-67');
  await form.getByRole('checkbox').check();
  const submission=page.waitForRequest(request=>request.url().endsWith('/api/leads')&&request.method()==='POST');
  await form.getByRole('button',{name:'Отправить запрос'}).click();
  const {submissionId}=(await submission).postDataJSON();
  await expect(page).toHaveURL(/\/spasibo$/);
  await expect(page.getByRole('heading',{name:'Заявка принята'})).toBeVisible();
  const {root}=JSON.parse(readFileSync('test-results/runtime.json','utf8'));
  await expect.poll(()=>{
    try { return readFileSync(join(root,'last-mail.eml'),'utf8'); }
    catch { return ''; }
  }).toContain('To: ops@example.test');
  let payload:unknown;
  if(process.env.FORTRACE_TEST_DATABASE_URL) {
    const connection=new pg.Client({connectionString:process.env.FORTRACE_TEST_DATABASE_URL});
    await connection.connect();
    try {
      const {rows}=await connection.query('SELECT payload FROM fortrace_leads WHERE id=$1',[submissionId]);
      payload=rows[0]?.payload;
    } finally {
      await connection.end();
    }
  } else {
    const db=new DatabaseSync(join(root,'leads.sqlite'),{readOnly:true});
    try {
      const row=db.prepare('SELECT payload FROM leads WHERE id=?').get(submissionId);
      payload=JSON.parse(String(row?.payload));
    } finally {
      db.close();
    }
  }
  expect(payload).toMatchObject({kind:'quote',values:{origin:'Москва',destination:'Казань'}});
});

test('server rejects malformed, foreign, oversized, spam and rate-limited requests',async({request})=>{
  expect((await request.post('/api/leads',{headers:{origin:'https://elsewhere.example'},data:payload()})).status()).toBe(403);
  expect((await request.post('/api/leads',{headers,data:{...payload(),website:'spam'}})).status()).toBe(422);
  expect((await request.post('/api/leads',{headers,data:{...payload(),consent:'no'}})).status()).toBe(422);
  expect((await request.post('/api/leads',{headers,data:{...payload(),phone:'invalid'}})).status()).toBe(422);
  expect((await request.post('/api/leads',{headers:{...headers,'content-type':'application/json'},data:Buffer.from('{')})).status()).toBe(400);
  expect((await request.post('/api/leads',{headers,data:{...payload(),comment:'x'.repeat(17000)}})).status()).toBe(413);
  const body=payload();
  expect((await request.post('/api/leads',{headers,data:body})).status()).toBe(201);
  expect((await request.post('/api/leads',{headers,data:body})).status()).toBe(201);
  expect((await request.post('/api/leads',{headers,data:{...body,destination:'Самара'}})).status()).toBe(409);
  expect((await request.post('/api/leads',{headers,data:payload()})).status()).toBe(201);
  const rejected=await request.post('/api/leads',{headers,data:payload()});
  expect(rejected.status()).toBe(429);
  expect(rejected.headers()['retry-after']).toBe('900');
});

test('commercial, carrier and full quote accept distinct validated payloads',async({request})=>{
  const identity={company:'Тестовая организация',name:'Контактное лицо',phone:'+7 999 123-45-67',email:'qa@example.test'};
  const full={...payload(),...identity,format:'full',cargo:'Палеты',weight:'800',volume:'2.5',date:'2027-01-15',vehicle:'Фургон'};
  const carrier={...payload(),...identity,kind:'carrier',format:'full',source:'/perevozchikam',payload:'3',fleet:'2',inn:'7707083893',region:'Москва',vehicle:'Фургон',lanes:'Юг — Центр'};
  const client={origin,'x-test-client-ip':'192.0.2.20'};
  expect((await request.post('/api/leads',{headers:client,data:full})).status()).toBe(201);
  expect((await request.post('/api/leads',{headers:client,data:{...full,submissionId:randomUUID(),kind:'commercial',source:'/zakazchikam'}})).status()).toBe(201);
  expect((await request.post('/api/leads',{headers:client,data:carrier})).status()).toBe(201);
  for(const invalid of [{inn:'1234567890'},{fleet:'0.2'},{payload:'0'}]){
    expect((await request.post('/api/leads',{headers:client,data:{...carrier,...invalid,submissionId:randomUUID()}})).status()).toBe(422);
  }
});

test('analytics requires permission and captures an attributed conversion',async({page})=>{
  test.skip(!metrikaId,'Requires an enabled test counter');
  let loaded=0;
  await page.route(`https://mc.yandex.ru/metrika/tag.js?id=${metrikaId}`,async route=>{
    loaded+=1;
    await route.fulfill({contentType:'application/javascript',body:'/* isolated analytics service fixture */'});
  });
  await page.goto('/?utm_source=qa&utm_campaign=corporate');
  await expect(page.getByRole('button',{name:'Разрешить'})).toBeVisible();
  expect(loaded).toBe(0);
  await page.getByRole('button',{name:'Отклонить'}).click();
  expect(loaded).toBe(0);
  await page.getByRole('button',{name:'Управление настройками cookie'}).click();
  await page.getByRole('button',{name:'Разрешить'}).click();
  await expect.poll(()=>loaded).toBe(1);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('fortrace-campaign') || '{}')))
    .toMatchObject({utm_source:'qa',utm_campaign:'corporate'});
  const form=page.locator('#quote-form');
  await form.getByLabel('Город отправления').fill('Москва');
  await form.getByLabel('Город назначения').fill('Казань');
  await form.getByLabel('Телефон').fill('+7 999 123-45-67');
  await form.getByRole('checkbox').check();
  const data=page.waitForRequest(request=>request.url().endsWith('/api/leads'));
  const event=page.evaluate(()=>new Promise<string[]>(resolve=>{
    const layer=window.dataLayer;
    if(!layer){resolve([]);return;}
    const push=layer.push.bind(layer);
    layer.push=(...items)=>{
      const size=push(...items);
      if(items.some(item=>item.event==='form_success')) resolve(layer.map(item=>String(item.event)));
      return size;
    };
  }));
  await form.getByRole('button',{name:'Отправить запрос'}).click();
  expect((await data).postDataJSON().attribution).toMatchObject({utm_source:'qa',utm_campaign:'corporate'});
  expect(await event).toEqual(['form_start','quote_submit','form_success']);
  await expect(page).toHaveURL(/\/spasibo$/);
  await expect.poll(()=>loaded).toBe(2);
  await page.locator('.desktop-menu').getByRole('link',{name:'Услуги',exact:true}).click();
  await expect(page).toHaveURL(/\/uslugi$/);
  await expect.poll(()=>page.evaluate(()=>window.fortraceMetrikaPage)).toBe('/uslugi');
  const tracked=await page.evaluate(()=>{
    const queue=window.ym as (typeof window.ym & {a?:IArguments[]});
    return queue?.a?.map(args=>args[1]);
  });
  expect(tracked?.filter(command=>command==='init')).toHaveLength(1);
  expect(tracked?.filter(command=>command==='hit')).toHaveLength(1);
  expect(loaded).toBe(2);
});

test('Metrika starts before hydration on public pages with prior consent',async({page,request})=>{
  test.skip(!metrikaId,'Requires an enabled test counter');
  for(const path of ['/','/geografiya','/cookies','/never-a-real-page']){
    const html=await (await request.get(path)).text();
    const body=html.indexOf('<body>');
    const counter=html.indexOf('id="fortrace-metrika"');
    expect(body).toBeGreaterThanOrEqual(0);
    expect(counter-body).toBeGreaterThan(0);
    expect(counter-body).toBeLessThan(60);
    expect(html).not.toContain('mc.yandex.ru/watch/');
  }
  await page.addInitScript(key=>localStorage.setItem(key,'yes'),analyticsConsentKey);
  await page.route('**/_next/static/**/*.js',route=>route.abort());
  let loaded=0;
  await page.route(`https://mc.yandex.ru/metrika/tag.js?id=${metrikaId}`,async route=>{
    loaded++;
    await route.fulfill({contentType:'application/javascript',body:'/* isolated analytics service fixture */'});
  });
  await page.goto('/crm/login');
  expect(loaded).toBe(0);
  await page.goto('/geografiya');
  await expect.poll(()=>loaded).toBe(1);
  const commands=await page.evaluate(()=>{
    const queue=window.ym as (typeof window.ym & {a?:IArguments[]});
    return queue?.a?.map(args=>Array.from(args));
  });
  expect(commands).toEqual([[metrikaId,'init',expect.objectContaining({
    ssr:true,webvisor:true,clickmap:true,ecommerce:'dataLayer',accurateTrackBounce:true,trackLinks:true,
  })]]);
});

test('Moscow contacts, supplied favicons and legal documents are published',async({page,request})=>{
  await page.goto('/kontakty');
  const details=page.locator('.contact-details');
  for(const value of ['ООО «ОДИН НА ОДИН»','9734021554','773401001','1257700576242','85052027','ул. Маршала Катукова, д. 22, к. 1.']){
    await expect(details).toContainText(value.replace(/\.$/,''));
  }
  await expect(details.getByRole('link',{name:'+7 (495) 741-94-01'})).toHaveAttribute('href','tel:+74957419401');
  await expect(details.getByRole('link',{name:'info@fortreis.ru'})).toHaveAttribute('href','mailto:info@fortreis.ru');
  for(const path of ['/privacy','/consent','/cookies']){
    await expect(page.locator(`.footer-bottom a[href="${path}"]`)).toHaveAttribute('target','_blank');
  }
  await expect(page.locator('head link[rel="icon"][href^="/favicon.ico"]')).toHaveCount(1);
  await expect(page.locator('head link[rel="icon"][href^="/icon.svg"]')).toHaveCount(1);
  expect((await (await request.get('/favicon.ico')).body()).equals(readFileSync('src/app/favicon.ico'))).toBe(true);
  expect((await (await request.get('/icon.svg')).body()).equals(readFileSync('public/brand/favicon.svg'))).toBe(true);
  expect(await (await request.get('/brand/russia.svg')).text()).not.toMatch(/Волгоград/i);
  for(const url of ['/privacy','/consent','/cookies']){
    await page.goto(url);
    await expect(page.locator('.legal-copy')).toContainText('info@fortreis.ru');
  }
});

test('cookie notice stays in the lower right and remembers dismissal',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const notice=page.getByRole('region',{name:'Настройки cookie'});
  await expect(notice).toBeVisible();
  const box=await notice.boundingBox();
  expect(box!.x+box!.width).toBeGreaterThan(350);
  expect(box!.y+box!.height).toBeGreaterThan(800);
  await notice.getByRole('button',{name:analyticsEnabled?'Отклонить':'Понятно'}).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(notice).toHaveCount(0);
  await page.getByRole('button',{name:'Управление настройками cookie'}).click();
  await expect(notice.getByRole('link',{name:'Подробнее'})).toHaveAttribute('href','/cookies');
});

test('loading date accepts Russian input and sends the selected calendar date as ISO',async({page})=>{
  await page.goto('/raschet');
  const form=page.locator('#quote-form');
  const date=form.getByLabel('Планируемая дата погрузки');
  await date.fill('31022027');
  await form.getByLabel('Особые условия перевозки').focus();
  await expect(form.getByText('Введите существующую дату в формате ДД.ММ.ГГГГ.')).toBeVisible();
  expect(await date.evaluate(input=>(input as HTMLInputElement).checkValidity())).toBe(false);
  await date.fill('05032027');
  await expect(date).toHaveValue('05.03.2027');
  await expect(form.locator('input[name="date"]')).toHaveValue('2027-03-05');

  await page.evaluate(()=>Object.defineProperty(HTMLInputElement.prototype,'showPicker',{value:undefined,configurable:true}));
  await form.getByRole('button',{name:'Открыть календарь'}).click();
  await form.getByLabel('Выбрать дату погрузки').fill('2027-03-06');
  await expect(date).toHaveValue('06.03.2027');

  for(const [label,value] of [
    ['Город отправления','Москва'],['Город назначения','Казань'],['Наименование груза','Коробки'],
    ['Вес, кг','25'],['Наименование организации или ИП','Тест'],['Контактное лицо','Иван'],
    ['Телефон','+7 999 123-45-67'],['Электронная почта','test@example.test'],
  ]) await form.getByLabel(label).fill(value);
  await form.getByRole('checkbox').check();
  const sent=page.waitForRequest(request=>request.method()==='POST' && request.url().endsWith('/api/leads'));
  await form.getByRole('button',{name:'Отправить запрос'}).click();
  expect((await sent).postDataJSON().date).toBe('2027-03-06');
  await expect(page).toHaveURL(/\/spasibo$/);
});
