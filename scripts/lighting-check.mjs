import {chromium} from "playwright";
const b=await chromium.launch({channel:'chromium',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:900}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(-700))})
const shot=async label=>{await p.waitForTimeout(1400); await p.screenshot({path:'output/playwright/lighting-'+label+'.png'})}
try{
await p.goto((process.env.URL||'http://127.0.0.1:3000')+'/configure',{timeout:120000})
await p.locator('.cfg canvas').waitFor({timeout:60000})
await p.locator('.cfg-progress').waitFor({state:'hidden',timeout:60000})
await shot('white')
await p.getByLabel('Tango Red').click()
await p.getByLabel('Headlights',{exact:true}).click()
await shot('red')
await p.getByLabel('Graphics quality').selectOption('high')
await p.waitForResponse(r=>r.url().endsWith('roxx.glb'),{timeout:6000}).catch(()=>{})
await p.getByLabel('Stealth Black').click()
await shot('black')
await p.getByLabel('Switch to outdoors').click()
await shot('outside')
await p.getByLabel('Camera preset').selectOption('Interior')
await shot('inside')
console.log({errors})
}finally{await b.close()}
