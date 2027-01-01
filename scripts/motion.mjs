import {chromium} from 'playwright'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const page=await b.newPage({viewport:{width:1440,height:900}})
try{
await page.goto(process.env.URL||'http://127.0.0.1:3000')
await page.locator('.ready').waitFor({timeout:60000})
await page.waitForTimeout(1500)
await page.getByText('Scroll to explore',{exact:true}).click()
await page.locator('.c1').waitFor()
await page.waitForTimeout(2000)
for(const name of ['LED headlamps','Front doors','Alloy wheels']){
 await page.getByLabel(name,{exact:true}).click()
 await page.locator('.popup').getByText(name,{exact:true}).waitFor()
 await page.getByLabel('Close detail').click()
}
console.log('PASS normal motion')
await page.evaluate(()=>window.scrollTo(0,5*innerHeight))
await page.locator('.c5').waitFor()
await page.waitForTimeout(1700)
await page.screenshot({path:'output/playwright/chapter-6.png'})
}finally{await b.close()}
