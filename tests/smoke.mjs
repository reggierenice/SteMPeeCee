// Hurtig prøve med det indbyggede test-beat: layout på telefon og pc, gemte projekter, projektfil, lydeksport og MIDI
// Kør: cd tests && npm install && npx playwright install chromium && npm test
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{fileURLToPath}from'node:url';import{chromium}from'playwright';
const R=fileURLToPath(new URL('..',import.meta.url)),T={html:'text/html; charset=utf-8',js:'text/javascript',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'};
const S=http.createServer((q,r)=>{const n=decodeURIComponent(new URL(q.url,'http://x').pathname).slice(1)||'index.html';fs.readFile(path.join(R,path.basename(n)),(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[n.split('.').pop()]||'application/octet-stream'});r.end(b)})});
await new Promise(f=>S.listen(0,'127.0.0.1',f));const U=`http://localhost:${S.address().port}/`;
let bad=0;const ck=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'FEJL',n,v?'':x)};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'stem-')),b=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--autoplay-policy=no-user-gesture-required']});
const msg=q=>q.evaluate(()=>document.getElementById('msg').textContent);
const start=async o=>{const c=await b.newContext({acceptDownloads:true,serviceWorkers:'block',...o}),q=await c.newPage(),er=[];q.on('pageerror',e=>er.push(e.message));
  await q.addInitScript(()=>{navigator.requestMIDIAccess=async()=>{const i={name:'Test Keys',state:'connected'};window.__in=i;return{inputs:new Map([['x',i]])}}});await ready(q);return{c,q,er}};
const ready=async q=>{await q.goto(U);await q.waitForFunction(()=>/is a test beat|Opened|Ready/.test(document.getElementById('msg').textContent),null,{timeout:90000})};
try{
  for(const[n,w,h]of[['telefon',390,844],['telefon på langs',844,390],['pc',1366,660],['stor pc',1920,970]]){
    const dt=w>1000,{c,q,er}=await start({viewport:{width:w,height:h},...(dt?{}:{hasTouch:true,isMobile:true})});
    for(const t of['chop','seq','song','live']){await q.click(`[data-t=${t}]`);await q.waitForTimeout(150);ck(`${n}, ${t}: intet stikker ud`,await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
    ck(`${n}: rigtigt layout`,await q.evaluate(()=>document.body.classList.contains('dt'))===dt);ck(`${n}: ingen fejl`,!er.length,er.join(' / '));await c.close()}
  const{c,q,er}=await start({viewport:{width:1500,height:800}});
  await q.click('#projects');await q.fill('#pdlg input','Smoke');await q.click('#psave');await q.waitForFunction(()=>/^Saved Smoke/.test(document.getElementById('msg').textContent),null,{timeout:60000});
  await ready(q);await q.click('#projects');await q.waitForTimeout(500);ck('projektet er der efter genstart',(await q.innerText('#pdlg')).toLowerCase().includes('smoke'));await q.click('#pclose');
  const get=async sel=>{const d=q.waitForEvent('download',{timeout:240000});await q.click(sel);const f=await d,p=path.join(tmp,f.suggestedFilename());await f.saveAs(p);return p};
  await q.click('#xbtn');const f=await get('#xmix');ck('sangen kan eksporteres',fs.statSync(f).size>5e5,fs.statSync(f).size);
  await q.waitForTimeout(500);await q.click('#kbtn');await q.click('[data-m=con]');await q.click('#kdlg [data-x]');await q.click('[data-t=chop]');
  await q.evaluate(()=>__in.onmidimessage({data:[0x99,38,100]}));await q.waitForTimeout(100);ck('MIDI-pad 3 spiller',/^\D*3\b/.test(await q.evaluate(()=>document.querySelector('.pad.sel,.pad[aria-pressed=true],.pad.on')?.innerText||'')),await msg(q));
  ck('ingen fejl undervejs',!er.length,er.join(' / '));await c.close();
}catch(e){bad++;console.log('FEJL',e.message.split('\n')[0])}finally{await b.close();S.close();fs.rmSync(tmp,{recursive:true,force:true})}
console.log(bad?`${bad} fejl`:'Alt i orden');process.exit(bad?1:0);
