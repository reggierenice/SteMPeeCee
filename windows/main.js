// SteMPeeCee som Windows-program: siden ligger inde i programmet, og nye udgaver hentes fra hjemmesiden, når der er net
const{app,BrowserWindow,protocol,session,shell,Menu,net}=require('electron'),fs=require('fs'),path=require('path');
const SITE=process.env.STEM_SITE||'https://reggierenice.github.io/SteMPeeCee/',IN=path.join(__dirname,'app'),HOME='app://stempeecee/';
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}}]);
app.setAppUserModelId('com.stempeecee.app');app.setName('SteMPeeCee');
if(process.env.STEM_DATA)app.setPath('userData',process.env.STEM_DATA);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required'); // så MIDI kan vække lyden
if(!app.requestSingleInstanceLock())app.quit();
const T={html:'text/html; charset=utf-8',js:'text/javascript',woff2:'font/woff2',png:'image/png',txt:'text/plain',webmanifest:'application/manifest+json'};
const own=()=>path.join(app.getPath('userData'),'latest.html');
const when=s=>{const m=/id="ver">Version (\d+ \w+ \d+, \d+:\d+)/.exec(s||'');return m?Date.parse(m[1].replace(',',''))||0:0};
const whole=s=>when(s)>0&&s.includes('SteMPeeCee')&&/<\/script>\s*(<\/body>\s*(<\/html>)?)?\s*$/.test(s);
let page='';
function pick(){page=fs.readFileSync(path.join(IN,'index.html'),'utf8');try{const l=fs.readFileSync(own(),'utf8');if(whole(l)&&when(l)>when(page))page=l}catch(e){}}
async function update(){try{const r=await net.fetch(SITE+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(20000)});if(!r.ok)return;const s=await r.text();if(whole(s)&&when(s)>when(page)){fs.writeFileSync(own()+'.new',s);fs.renameSync(own()+'.new',own());return s}}catch(e){}}
const ISO={'cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'require-corp'}; // så splitteren må bruge flere kerner
async function serve(q){const n=decodeURIComponent(new URL(q.url).pathname).slice(1)||'index.html';
  if(n==='index.html')return new Response(page,{headers:{...ISO,'content-type':T.html,'cache-control':'no-store'}});
  if(n==='sw.js'||!/^[\w.-]+$/.test(n)||n.startsWith('.'))return new Response('',{status:404});
  const h={...ISO,'content-type':T[n.split('.').pop()]||'application/octet-stream'};
  try{return new Response(await fs.promises.readFile(path.join(IN,n)),{headers:h})}catch(e){}
  try{const r=await net.fetch(SITE+n);if(r.ok)return new Response(await r.arrayBuffer(),{headers:h})}catch(e){}
  return new Response('',{status:404})}
let W=null;const SF=()=>path.join(app.getPath('userData'),'window.json');
function open(){let z={width:1500,height:900,max:true};try{z={...z,...JSON.parse(fs.readFileSync(SF(),'utf8'))}}catch(e){}
  W=new BrowserWindow({width:z.width,height:z.height,minWidth:1140,minHeight:640,useContentSize:true,show:false,backgroundColor:'#33312e',title:'SteMPeeCee',icon:path.join(__dirname,'build/icon.png'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,spellcheck:false}});
  if(z.max)W.maximize();W.once('ready-to-show',()=>W.show());
  W.on('close',()=>{try{const b=W.getNormalBounds();fs.writeFileSync(SF(),JSON.stringify({width:b.width,height:b.height,max:W.isMaximized()}))}catch(e){}});
  W.on('closed',()=>{W=null});
  W.webContents.on('will-prevent-unload',e=>e.preventDefault());
  W.webContents.on('will-navigate',(e,u)=>{if(!u.startsWith(HOME))e.preventDefault()});
  W.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))shell.openExternal(url);return{action:'deny'}});
  W.webContents.on('before-input-event',(e,i)=>{if(i.type==='keyDown'&&i.key==='F11'){W.setFullScreen(!W.isFullScreen());e.preventDefault()}});
  W.webContents.on('render-process-gone',()=>{if(W)W.webContents.reload()}); // arbejdet ligger gemt som kladde
  W.loadURL(HOME)}
app.on('second-instance',()=>{if(W){if(W.isMinimized())W.restore();W.focus()}});
app.on('window-all-closed',()=>app.quit());
app.whenReady().then(async()=>{Menu.setApplicationMenu(null);
  const ok=['midi','midiSysex','persistent-storage','fullscreen','clipboard-sanitized-write'],mine=u=>(u||'').startsWith('app://stempeecee');
  session.defaultSession.setPermissionRequestHandler((w,p,cb,d)=>cb(ok.includes(p)&&mine(d.requestingUrl||w?.getURL())));
  session.defaultSession.setPermissionCheckHandler((w,p,o)=>ok.includes(p)&&mine(o||w?.getURL()));
  pick();protocol.handle('app',serve);
  const s=await Promise.race([update(),new Promise(f=>setTimeout(f,2500))]);if(s)page=s; // ellers er den med næste gang
  open()});
