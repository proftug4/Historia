import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cp,mkdir,mkdtemp,readFile,readdir,rename,rm,stat,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {decodeFile,MAX_PACKAGE,packageSchema,validatePackage} from '../web/model.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
const format=value=>JSON.stringify(value,null,2)+'\n';
export async function discover(root='content') {
  const children=await readdir(root,{withFileTypes:true});
  const dirs=children.filter(entry=>!entry.name.startsWith('.')).sort((a,b)=>a.name.localeCompare(b.name,'en'));
  const packages=[];
  for(const entry of dirs) {
    const id=entry.name;
    if(!entry.isDirectory())throw new Error('Expected package directory: '+id);
    const path=join(root,id,'package.json');
    const inside=await readdir(join(root,id),{withFileTypes:true});
    if(!inside.find(item=>item.name==='package.json')?.isFile())throw new Error('Missing regular package.json: '+id);
    if((await stat(path)).size>Math.ceil(MAX_PACKAGE/3)*4+2*1024*1024)throw new Error('Package too large: '+id);
    const input=await readFile(path,'utf8');
    let pack;
    try{pack=JSON.parse(input);}
    catch{throw new Error('Invalid JSON: '+path);}
    const errors=validatePackage(pack);
    if(errors.length)throw new Error(path+'\n'+errors.join('\n'));
    if(pack.narrative.id!==id)throw new Error('Package directory must match id: '+id);
    packages.push({pack,revision:digest(JSON.stringify(pack))});
  }
  if(!packages.length)throw new Error('No narratives discovered');
  return packages;
}
export function catalogue(packages) {
  const stories=packages.map(({pack:{narrative:n},revision})=>{
    const base='./stories/'+n.id+'/'+revision+'/';
    return {id:n.id,revision,title:n.title,summary:n.summary,regions:n.regions,themes:n.themes,
      start:Math.min(...n.periods.map(p=>p.start)),end:Math.max(...n.periods.map(p=>p.end)),
      cover:base+'assets/'+n.resources.find(item=>item.id===n.cover).file,manifest:base+'narrative.json',base};
  });
  stories.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id,'en'));
  return {version:1,stories};
}
export function checkBaseline(packages,ref) {
  if(!ref||/^0+$/.test(ref))return;
  const files=execFileSync('git',['ls-tree','-r','--name-only',ref,'content'],{encoding:'utf8'}).trim().split('\n');
  const loaded=new Map(packages.map(({pack})=>[pack.narrative.id,pack.narrative]));
  for(const path of files.filter(value=>/^content\/[^/]+\/package\.json$/.test(value))) {
    const previous=JSON.parse(execFileSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:40*1024*1024})).narrative;
    const current=loaded.get(previous.id);
    if(!current)throw new Error('Published narrative ID removed: '+previous.id);
    const retained=new Set(current.events.map(event=>event.id));
    for(const event of previous.events)if(!retained.has(event.id))throw new Error('Published event ID removed: '+previous.id+'/'+event.id);
  }
}
async function integrity(path) {
  return 'sha256-'+createHash('sha256').update(await readFile(path)).digest('base64');
}
async function bytesUnder(dir) {
  const result=[];
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    const path=join(dir,entry.name);
    if(entry.isDirectory())result.push(...await bytesUnder(path));
    else result.push(await readFile(path));
  }
  return result;
}
export async function build({packages,output='dist',commit='local'}={}) {
  packages??=await discover();
  const catalog=catalogue(packages);
  const artifact=resolve(output);
  await mkdir(dirname(artifact),{recursive:true});
  const temp=await mkdtemp(join(dirname(artifact),'.historia-build-'));
  try {
    await cp('web',temp,{recursive:true});
    for(const file of ['art/mark.svg','art/serif.ttf','art/hero.webp','art/land.json','art/social.jpg','editor.js'])await stat(join(temp,file));
    const fingerprint=createHash('sha256');
    for(const bytes of await bytesUnder('web'))fingerprint.update(bytes);
    fingerprint.update(JSON.stringify(catalog)).update(commit);
    const generation=fingerprint.digest('hex').slice(0,16);
    // A document and its module graph must address the same release, even
    // before the first worker controls the page.
    const release='./releases/'+generation+'/';
    await writeFile(join(temp,'catalog.json'),format(catalog));
    const shell={};
    for(const file of ['app.js','dom.js','engine.js','model.js','editor.js','style.css','catalog.json',
      'art/mark.svg','art/serif.ttf','art/hero.webp','art/land.json']) {
      const path=release+file;
      await cp(join(temp,file),join(temp,path));
      shell[path]=await integrity(join(temp,path));
    }
    const index=join(temp,'index.html');
    await writeFile(index,(await readFile(index,'utf8')).replaceAll('__RELEASE__',release));
    shell['./index.html']=await integrity(index);
    const worker=await readFile(join(temp,'sw.js'),'utf8');
    await writeFile(join(temp,'sw.js'),worker.replace('__BUILD__',generation).replace('__SHELL__',JSON.stringify(shell)));
    await mkdir(join(temp,'schema'));
    await writeFile(join(temp,'schema','package-v1.json'),format(packageSchema));
    await writeFile(join(temp,'version.json'),format({version:'1.0.0',commit,generation,stories:catalog.stories.length}));
    await writeFile(join(temp,'.nojekyll'),'');
    for(const {pack:{narrative,files},revision} of packages) {
      const target=join(temp,'stories',narrative.id,revision);
      await mkdir(join(target,'assets'),{recursive:true});
      await writeFile(join(target,'narrative.json'),format(narrative));
      for(const file of files)await writeFile(join(target,'assets',file.name),decodeFile(file.base64));
    }
    await rm(artifact,{recursive:true,force:true});
    await rename(temp,artifact);
    return catalog;
  } catch(error) {
    await rm(temp,{recursive:true,force:true});
    throw error;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const packages=await discover();
    checkBaseline(packages,process.env.HISTORIA_BASELINE);
    if(!process.argv.includes('--validate'))await build({packages,commit:process.env.GITHUB_SHA??'local'});
    for(const {pack:{narrative:n}} of packages)console.log(n.id,n.events.length+' events',(n.entities??[]).filter(e=>e.kind==='person').length+' people',n.sources.length+' sources',n.resources.length+' resources');
  } catch(error){console.error(error.message);process.exitCode=1;}
}
