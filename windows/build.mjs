// Bygger dist/SteMPeeCee-Setup.exe. Kræver Node og NSIS (winget install NSIS.NSIS)
import fs from 'node:fs';import path from 'node:path';import{execFileSync,execSync}from'node:child_process';import{fileURLToPath}from'node:url';
const D=path.dirname(fileURLToPath(import.meta.url));process.chdir(D);
const F=['index.html','jszip.min.js','lame.js','font.woff2','font-license.txt','lame-license.txt','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-mask.png'];
fs.rmSync('app',{recursive:true,force:true});fs.mkdirSync('app');for(const f of F)fs.copyFileSync(path.join('..',f),path.join('app',f));
if(!process.argv.includes('--copy')){
  fs.rmSync('dist',{recursive:true,force:true});
  execSync('npx electron-builder --win dir --x64 --publish never',{stdio:'inherit'});
  const nsis=['C:\\Program Files (x86)\\NSIS\\makensis.exe','C:\\Program Files\\NSIS\\makensis.exe'].find(p=>fs.existsSync(p))||'makensis';
  try{execFileSync(nsis,[process.platform==='win32'?'/V2':'-V2','setup.nsi'],{stdio:'inherit'})}catch(e){console.error('\nInstallationsfilen blev ikke bygget. Mangler NSIS? Kør: winget install NSIS.NSIS');process.exit(1)}
  console.log('Klar: windows/dist/SteMPeeCee-Setup.exe')}
