import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({args:['--disable-webgl']})
const page=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
const base=process.env.URL||'http://127.0.0.1:3000'
const shot=async name=>{await page.waitForTimeout(600);await page.screenshot({path:'output/playwright/'+name+'.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)}
page.on('pageerror',e=>console.error(e.message))
try{
await page.goto(base)
await page.locator('.static').waitFor()
await shot('fallback')
await page.getByLabel('Open menu').click()
await page.locator('dialog').getByText('Models',{exact:true}).click()
await page.locator('.cat-link').first().waitFor()
await page.getByRole('button',{name:'Electric',exact:true}).click()
assert.equal(await page.locator('.cat-link').count(),2)
await page.getByRole('button',{name:'All models'}).click()
for(const name of ['Thar ROXX','Scorpio N','BE 6'])await page.getByLabel('Compare '+name,{exact:true}).click()
await page.locator('a[href^="/compare?"]').first().click()
await page.waitForURL('**/compare?**')
await shot('compare-three')
await page.goto(base+'/configure?color=Tango+Red&wheels=Trail')
await page.locator('.cfg-static').waitFor()
assert.equal(await page.getByLabel('Tango Red').getAttribute('aria-pressed'),'true')
await shot('configure-fallback')
console.log('PASS menu, inventory filtering, comparison, fallback & shared paint')
}finally{await b.close()}
