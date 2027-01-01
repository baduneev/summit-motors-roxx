import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
const base=process.env.URL||'http://127.0.0.1:3000'
const out='output/playwright/'
fs.mkdirSync(out,{recursive:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
const shot=async n=>{await page.waitForTimeout(600);await page.screenshot({path:out+n+'.png'})}
const btn=name=>page.getByRole('button',{name,exact:true}).first()
const go=async path=>{await page.goto(base+path,{timeout:90000});await page.waitForTimeout(750)}
const test=async(name,fn)=>{try{await fn();console.log('PASS',name)}catch(e){console.error('FAIL',name,e.message.slice(0,450));process.exitCode=1}}
page.setDefaultTimeout(16000)
await test('EMI',async()=>{
 await go('/finance')
 const inputs=page.locator('input')
 for(const [i,n] of ['1200000','200000','0','10'].entries())await inputs.nth(i).fill(n)
 assert.equal(await page.locator('.loan h2').innerText(),'NPR 1,00,000')
 await inputs.nth(2).fill('12')
 assert.equal(await page.locator('.loan h2').innerText(),'NPR 1,05,582')
 await shot('finance')
})
await test('booking',async()=>{
 await go('/contact')
 await btn('Book a Test Drive').click()
 for(const [k,v] of Object.entries({name:'Preview QA',phone:'0000000000',email:'qa@example.com',date:new Date(Date.now()+86400000*5).toISOString().slice(0,10),time:'12:00'}))await page.locator('[name='+k+']').fill(v)
 await shot('booking')
 if(process.env.TEST_WRITES==='1'){await btn('Request test drive').click();await page.getByText('Request received.').waitFor()}
})
await test('config',async()=>{
 await go('/configure')
 await page.locator('.cfg canvas').waitFor()
 await page.locator('.cfg-progress').waitFor({state:'hidden',timeout:60000})
 await shot('configure')
 await btn('Tango Red').click()
 await btn('Trail').click()
 await btn('Front doors').click()
 await btn('Headlights').click()
 await btn('Switch to outdoors').click()
 await page.locator('[aria-label=Variant]').selectOption({index:1})
 await shot('custom')
 for(const x of ['Front','Rear','Side','Rear three-quarter','Top','Interior','Front three-quarter']){
 await page.getByLabel('Camera preset').selectOption(x)
 await page.waitForTimeout(250)}
 await btn('Summary').click()
 await btn('Request a quotation').click()
 assert.match(await page.locator('textarea').inputValue(),/Tango Red/)
})
await test('hotspots',async()=>{
 await go('/')
 await page.locator('.ready').waitFor({timeout:60000})
 await page.evaluate(()=>window.scrollTo(0,innerHeight))
 for(const name of ['LED headlamps','Front doors','Alloy wheels']){
 await btn(name).click()
 await page.locator('.popup').getByText(name,{exact:true}).waitFor()
 await btn('Close detail').click()}
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.locator('.c0').waitFor()
 for(let [width,height] of [[390,844],[360,800],[768,1024]]){await page.setViewportSize({width,height});await shot('home-'+width)}
})
console.log({errors})
await browser.close()
