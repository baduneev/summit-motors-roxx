import {chromium} from 'playwright'
import fs from 'node:fs'
const folder='output/playwright/'
fs.mkdirSync(folder,{recursive:true})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const p=await b.newPage()
p.on('pageerror',e=>console.log('Page error',e.message))
p.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.text().slice(0,200))})
await p.setViewportSize({width:1440,height:900})
await p.goto(process.env.URL||'http://127.0.0.1:3000',{timeout:120000,waitUntil:'domcontentloaded'})
await p.locator('.ready').waitFor({timeout:90000})
await p.evaluate(()=>document.fonts.ready)
for(const [width,height] of [[1440,900],[390,844],[1366,768],[1024,768],[768,1024],[360,800],[1920,1080]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(width===1440?2700:900)
 console.log(width,await p.evaluate(()=>[document.documentElement.scrollWidth,document.querySelector('canvas')?.width,document.querySelector('.static')?.innerText]))
 await p.screenshot({path:folder+'home-'+width+'.png'})
}
await b.close()
