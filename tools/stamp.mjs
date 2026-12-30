// Køres før hver udgivelse: ny versionsdato i index.html og nyt navn til browserens lager i sw.js.
// Windows-programmet henter kun en ny udgave, hvis datoen er nyere end den, det har.
import fs from 'node:fs';import{createHash}from'node:crypto';import{fileURLToPath}from'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',day:'numeric',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
const v=`${+p.day} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[p.month-1]} ${p.year}, ${p.hour}:${p.minute}`,re=/(id="ver">Version )[^<]*/;
let s=fs.readFileSync('index.html','utf8');if(!re.test(s))throw Error('Fandt ikke versionslinjen i index.html');
s=s.replace(re,(_,a)=>a+v);fs.writeFileSync('index.html',s);
const h=createHash('sha1').update(s);for(const f of['jszip.min.js','lame.js','font.woff2'])h.update(fs.readFileSync(f));
let w=fs.readFileSync('sw.js','utf8');const r2=/const C='stempeecee-[^']*'/;if(!r2.test(w))throw Error('Fandt ikke lagernavnet i sw.js');
fs.writeFileSync('sw.js',w.replace(r2,`const C='stempeecee-${h.digest('hex').slice(0,8)}'`));console.log('Version '+v);
