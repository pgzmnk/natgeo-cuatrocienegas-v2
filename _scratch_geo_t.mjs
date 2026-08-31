import { chromium } from '@playwright/test';
const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1194/chrome-linux/chrome',proxy:{server:process.env.HTTPS_PROXY},args:['--no-sandbox','--disable-quic','--disable-features=NetworkServiceInProcess','--disable-http2']});
const p=await b.newPage();
try{const r=await p.goto('https://cienegas.org/en/articles/pozachurince',{waitUntil:'domcontentloaded',timeout:60000});console.log('status',r.status(),'len',(await p.content()).length);}catch(e){console.log('ERR',e.message.split('\n')[0]);}
await b.close();
