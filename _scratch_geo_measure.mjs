import { chromium } from '@playwright/test';
import fs from 'fs';
const EXE='/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const D='/home/user/natgeo-cuatrocienegas-v2/_scratch_geo/';
const slugs=['pozachurince','labecerra','mezquites','playitas','lagunachurince','pozasazules','pozatortuga','ejidos'];

const COUNT = `(() => {
  const words = t => (t||'').replace(/\\s+/g,' ').trim().split(' ').filter(w=>/[\\p{L}\\p{N}]/u.test(w)).length;
  const clean = n => { if(!n) return ''; const c=n.cloneNode(true); c.querySelectorAll('script,style,noscript,template').forEach(e=>e.remove()); return c.textContent; };
  const art = document.querySelector('article');
  const main = document.querySelector('main');
  const rtVisible = [...document.querySelectorAll('.webflow-richtext')].filter(n=>!n.closest('[hidden]'));
  const hidden = [...document.querySelectorAll('[hidden][id^="S:"]')];
  return {
    articleWords: words(clean(art)),
    mainWords: words(clean(main)),
    bodyWords: words(clean(document.body)),
    bodyInnerText: words(document.body.innerText),
    visibleRichtextWords: rtVisible.reduce((a,n)=>a+words(clean(n)),0),
    hiddenBlocks: hidden.length,
    hiddenWords: hidden.reduce((a,n)=>a+words(clean(n)),0),
    loadingPlaceholders: [...document.querySelectorAll('.webflow-richtext--empty')].length,
    pInArticle: art?art.querySelectorAll('p').length:0,
    pInDoc: document.querySelectorAll('p').length,
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h=>h.tagName+' :: '+h.textContent.replace(/\\s+/g,' ').trim().slice(0,95))
  };
})()`;

const b = await chromium.launch({executablePath:EXE, args:['--no-sandbox','--allow-file-access-from-files']});
const out={};
// NO-JS on PRODUCTION bytes (saved by curl), parsed in a real DOM
const ctxN = await b.newContext({javaScriptEnabled:false});
for (const s of [...slugs,'landing']){
  const f = s==='landing' ? D+'en-landing.html' : D+'en-'+s+'.html';
  const p = await ctxN.newPage();
  await p.goto('file://'+f,{waitUntil:'domcontentloaded'});
  out[s]={nojs: await p.evaluate(COUNT)};
  await p.close();
}
await ctxN.close();
// JS on localhost:3820
const ctxJ = await b.newContext({proxy:{server:'direct://'}});
for (const s of [...slugs,'landing']){
  const url = s==='landing' ? 'http://localhost:3820/en' : 'http://localhost:3820/en/articles/'+s;
  const p = await ctxJ.newPage();
  let ok=false;
  for(let t=0;t<6 && !ok;t++){
    try{ await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000}); ok=true; }
    catch(e){ console.error('retry '+s+' '+t+' '+e.message.split('\n')[0]); await p.waitForTimeout(3000); }
  }
  if(!ok){ out[s].js={error:'nav failed'}; await p.close(); continue; }
  let prev=-1,stable=0;
  for(let i=0;i<45;i++){
    await p.waitForTimeout(1000);
    const n = await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').trim().split(' ').length);
    if(n===prev){ if(++stable>=4) break; } else stable=0;
    prev=n;
  }
  out[s].js = await p.evaluate(COUNT);
  await p.close();
}
await ctxJ.close();
await b.close();
for(const k of Object.keys(out)){
  const n=out[k].nojs,j=out[k].js;
  console.log(k.padEnd(16)+' NOJS art='+String(n.articleWords).padStart(5)+' main='+String(n.mainWords).padStart(5)+' body='+String(n.bodyWords).padStart(5)+' innerText='+String(n.bodyInnerText).padStart(5)+' hidden='+n.hiddenBlocks+'/'+String(n.hiddenWords).padStart(5)+' ph='+n.loadingPlaceholders+' p='+n.pInDoc+
    ' || JS art='+String(j.articleWords).padStart(5)+' main='+String(j.mainWords).padStart(5)+' body='+String(j.bodyWords).padStart(5)+' innerText='+String(j.bodyInnerText).padStart(5)+' p='+j.pInDoc);
}
fs.writeFileSync(D+'measure.json',JSON.stringify(out,null,1));
