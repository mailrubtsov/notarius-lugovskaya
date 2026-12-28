const {chromium}=require('playwright');
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const url=process.env.SITE_URL||"http://127.0.0.1:8796/04/";
const widths=[303,304,305,320,335,351,352,353,336,337,359,360,361,374,375,376,390,415,416,417,430,479,480,481,519,520,521,559,560,561,607,608,609,620,735,736,737,739,740,741,768,820,899,900,901,979,980,981,1024,1119,1120,1121,1159,1160,1161,1249,1250,1251,1280,1295,1296,1297,1319,1320,1321,1366,1439,1440,1441,1600,1899,1900,1901,1920];
const root=path.join(__dirname,'..','04');
const guide='uslugi-notariusa/notarialnoe-udostoverenie-doverennosti/';
const library='uslugi-notariusa/';
const urls=[...fs.readFileSync(path.join(root,'sitemap.xml'),'utf-8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname.slice(1));
const issues=new Set();
let checks=0;
(async()=>{
const browser=await chromium.launch();
const open=async(js=true)=>{
 const p=await browser.newPage({reducedMotion:'reduce',javaScriptEnabled:js});
 p.setDefaultTimeout(4000);
 // Keep bulk page and resize tests independent of the external calendar.
 await p.route('https://n1299875.yclients.com/',route=>route.fulfill({
   contentType:'text/html',body:'<p id="booking-ready">Calendar</p>'
 }));
 p.on('pageerror',e=>issues.add(p.url()+' '+e.message));
 p.on('response',r=>{if(r.status()>=400)issues.add(r.url()+' '+r.status())});
 return p
}
const p=await open();
await p.goto(new URL('../',url).href)
for(const width of [320,390,739,740,741,768,949,950,951,1440]){
 await p.setViewportSize({width,height:900});
 await p.evaluate(()=>document.fonts.ready)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'gallery '+width)
}
await p.click('.current')
await p.waitForSelector('.cover')

async function inspect(width,large=false) {
 await p.setViewportSize({width,height:900});
 const errors=await p.evaluate(async()=>{
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const result=[];
  for(const column of document.querySelectorAll('.footer-group > div')){
    let bottom=0;
    for(const a of column.querySelectorAll('a')){
      const r=a.getBoundingClientRect();
      if(r.width && r.top+1<bottom)result.push('footer overlap '+a.textContent);
      bottom=r.bottom;
    }
  }
  const frame=document.querySelector('#ms_booking_iframe');
  if(frame){
    const panel=frame.closest('#online').getBoundingClientRect();
    const card=document.querySelector('.schedule').getBoundingClientRect();
    const overlaps=panel.top<card.bottom && panel.bottom>card.top && panel.left<card.right && panel.right>card.left;
    if(overlaps||panel.left<0||panel.right>innerWidth+1||frame.clientHeight<650)result.push('booking layout');
  }
  if(document.documentElement.scrollWidth>innerWidth)result.push('page overflow '+document.documentElement.scrollWidth);
  for(const node of document.querySelectorAll('h1,h2,h3,.article-grid a,.guide-head .button,.article-grid summary,.guide-group a,.library-nav a,.part p,.guide-check label,.guide-visit a,.guide-head .eyebrow,.guide-check button,.related a,.rate-group td,.rate-group th,.rate-group summary,.rate-controls button,.rate-meta,.detail-body a')){
    const r=node.getBoundingClientRect();
    if(!r.width) continue;
    if(r.left< -2||r.right>innerWidth+2||node.clientWidth&&node.scrollWidth>node.clientWidth+3)result.push(node.tagName+':'+node.textContent.slice(0,40));
  }
  return result
 });
 checks++;
 for(const err of errors)issues.add(p.url().slice(url.length)+' '+width+(large?' large':'')+' '+err)
}
for (const part of urls){
 await p.goto(url+part)
 for(const w of [320,390,768,1440])await inspect(w)
 if(['',guide,library,'o-notariuse/','voprosy-i-otvety-notariusa/','kontakty/','tarify-i-lgoty/','notarialnoe-deystvie/tarify/','otzyvy/','poleznoe/dva-goroda/','kontakty/notarius-v-butovo/','privacy-policy/','reestry/','poleznoe/'].includes(part)){
  for(const w of widths)await inspect(w)
  await p.click('#vision')
  for(const w of [320,390,768,1440])await inspect(w,true)
  await p.click('#vision')
 }
}
console.log(checks,'sizes checked',issues.size,'issues',[...issues].slice(0,20))
await p.setViewportSize({width:1440,height:940});
await p.goto(url);
await p.keyboard.press('Tab')
await p.keyboard.press('Enter')
await p.waitForURL('**/#main')
await p.click('.cover .primary')
await p.waitForURL(url+'#online')
await p.frameLocator('#ms_booking_iframe').locator('#booking-ready').waitFor()
assert.equal(await p.locator('#online').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.masthead').getBoundingClientRect().bottom),true)
await p.click('.office-title')
await p.waitForURL(url+'#reception-hours')
await p.click('.days [aria-label="Воскресенье"]')
assert.equal(await p.textContent('.day-hours'),'10:00–16:00')
await p.click('.days [aria-label="Суббота"]')
assert.equal(await p.textContent('.day-hours'),'10:00–17:00')
await p.click('.days [aria-label="Среда"]')
assert.equal(await p.textContent('.day-hours'),'09:00–19:00')
assert((await p.textContent('.break')).includes('13:45'))
await p.click('.way-nav button:last-child')
assert.equal(await p.textContent('.way-nav output'),'2 из 5')
await p.click('.way-nav button:first-child')
assert.equal(await p.textContent('.way-nav output'),'1 из 5')
await p.fill('#faq-search','диплоффф')
assert(await p.isVisible('.faq-none'))
await p.click('.faq-reset')
await p.fill('search input','ошибочный поиск')
assert(await p.isVisible('.empty'))
await p.click('#reset-actions')
await p.click('[data-filter=business]')
assert(await p.locator('#category-family').isHidden())
await p.click('[data-filter=all]')
await p.fill('search input','оформление доверенности')
await p.getByRole('link',{name:'Оформление доверенности',exact:true}).first().click()
await p.waitForURL(url+guide)
await p.click('.guide-head [href="#documents"]')
await p.locator('.guide-check label').first().click()
assert((await p.textContent('.guide-check output')).startsWith('1 из'))
await p.emulateMedia({media:'print'})
assert(await p.isVisible('.print-contact') && !await p.isVisible('.cases'))
await p.emulateMedia({media:'screen'})
await p.click('.guide-check .clear-list')
assert((await p.textContent('.guide-check output')).startsWith('0 из'))
await p.click('.guide-head .outline')
await p.waitForSelector('#chosen-action')
assert((await p.textContent('#chosen-action')).includes('Оформление доверенности'))
await p.click('#message button[type=submit]')
assert((await p.textContent('#error')).includes('Введите'))
await p.click('#nav a[data-area="fees"]')
await p.waitForURL(url+'notarialnoe-deystvie/tarify/')
await p.click('.guide-head .primary')
await p.fill('.rate-controls input','брачный договор')
await p.click('[data-year="2027"]')
assert.equal(await p.locator('.rate-group:visible').count(),2)
assert.equal(await p.locator('#rate-4 [data-edition]:visible').textContent().then(t=>t.replace(/\s/g,'')), '2027г.16500₽')
await p.click('[data-year="2026"]')
assert((await p.locator('#rate-4 [data-edition]:visible').textContent()).replace(/\s/g,'').includes('15000₽'))
await p.selectOption('.rate-controls select','family')
assert.equal(await p.locator('.rate-group:visible').count(),1)
await p.fill('.rate-controls input','абвгд')
assert.equal(await p.locator('.rate-group:visible').count(),0)
await p.click('.rate-reset')
await p.fill('.rate-controls input','доверенность на квартиру')
await p.waitForSelector('#rate-21')
await p.click('.rate-reset')
await p.evaluate(()=>document.querySelectorAll('.rate-group details,.rate-group').forEach(t=>t.open=true))
for (const w of [320,375,390,480,481,739,740,741,768,900,901,1120,1121,1440]) await inspect(w)
await p.goto(url+'notarialnoe-deystvie/tarify/?year=2027#rate-46')
await p.waitForSelector('#fees-inheritance[open] #rate-46:target [data-edition="2027"]')
await p.click('#rate-46 .rate-return')
await p.click('.guide-head .outline')
await p.waitForURL(url+'tarify-i-lgoty/')
await p.click('#benefits a[href*="tema=lgoty"]')
await p.waitForURL('**/kontakty/?tema=lgoty#message')
assert.equal(await p.locator('#subject').evaluate(el=>el.selectedIndex),2)
assert.equal(await p.locator('#hint a').evaluate(a=>a.href),url+'privacy-policy/')
let mapRequests=0
await p.route('https://yandex.ru/map-widget/**',route=>{
 mapRequests++
 return route.fulfill({contentType:'text/html',body:'<p>Карта</p>'})
})
await p.goto(url+'kontakty/#map')
await p.waitForSelector('.map-tabs')
assert.equal(await p.locator('#map iframe').count(),0)
assert.equal(mapRequests,0)
await p.click('.map-tabs [aria-controls="yandex"]')
await p.frameLocator('#map iframe').locator('p').waitFor()
assert.equal(mapRequests,1)
await p.click('.map-tabs [aria-controls="plan"]')
assert.equal(await p.locator('#map iframe').count(),0)
await p.goto(url+'voprosy-i-otvety-notariusa/#documents-1')
await p.waitForSelector('#documents-1[open]')
await p.goto(url+library)
await p.fill('#guide-search','на прописку')
await p.waitForSelector('.guide-entry details[open] li:visible')
assert(await p.locator('.guide-entry:visible').count()>0)
await p.fill('#guide-search','абвгдф')
assert.equal(await p.locator('.guide-entry:visible').count(),0)
await p.click('#guide-clear')
await p.locator('.guide-entry summary').first().click()
await p.locator('.guide-entry details a').first().click()
await p.waitForSelector('.cases details[open]:target')
await p.setViewportSize({width:390,height:844})
await p.click('.contents-button')
await p.click('#contents [href="#documents"]')
await p.click('.menu-toggle')
await p.click('#nav [aria-controls="action-list"]')
await p.locator('#action-list [data-audience="business"] a').first().click()
await p.waitForURL(url+'uslugi-notariusa/biznesu/')
await p.click('#vision')
await p.locator('.guide-entry h3 a').first().click()
await p.waitForSelector('html.large .guide-check')
await p.click('#vision')
await p.goto(url+guide)
await p.click('.guide-visit a.primary')
await p.waitForURL(url+'kontakty/#online')
await p.frameLocator('#ms_booking_iframe').locator('#booking-ready').waitFor()
assert(await p.locator('#online .booking-help a').isVisible())
await p.goto(url)
await p.click('.menu-toggle')
await p.click('#nav a[data-area="booking"]')
assert(!(await p.isVisible('#nav')))
await p.waitForURL(url+'#online')
await p.frameLocator('#ms_booking_iframe').locator('#booking-ready').waitFor()
const fallback=await open()
await fallback.route('**/*.woff2',r=>r.abort())
await fallback.goto(url+'uslugi-notariusa/notarius-po-nasledstvennym-delam/')
for(const width of [320,390,741,768,1121,1440]){
 await fallback.setViewportSize({width,height:900});
 await fallback.evaluate(()=>document.fonts.ready)
 assert(await fallback.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fallback font overflow '+width)
}
const plain=await open(false)
await plain.goto(url+'notarialnoe-deystvie/tarify/')
assert(await plain.isVisible('#rate-21 [data-edition="2026"]') && await plain.isVisible('#rate-21 [data-edition="2027"]'))
await plain.goto(url+guide)
assert(await plain.isVisible('#documents label') && await plain.isVisible('.guide-sources a'))
await p.goto(require('node:url').pathToFileURL(path.join(root,library,'index.html')).href)
await p.locator('.guide-entry h3 a').first().click()
await p.waitForSelector('.guide-check')
console.log('Final',checks,'checks',issues.size,'errors',[...issues].slice(0,20));
await browser.close();
assert.equal(issues.size,0);
console.log('Passed booking, search, checklist, print, contact, fees, FAQ, mobile menu, case, no JS and file navigation');
})().catch(err=>{console.error(err);process.exit(1)})
