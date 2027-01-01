import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {build,discover} from '../scripts/build.mjs';
import {server} from '../scripts/serve.mjs';
import {normal} from '../web/dom.js';
import {validatePackage} from '../web/model.js';
import {example} from './fixture.mjs';

const temp=await mkdtemp(join(tmpdir(),'historia-browser-'));
const output=join(temp,'site');
const packs=await discover();
const catalog=await build({packages:packs,output,commit:'browser-first'});
const app=server(output);
app.listen(0,'127.0.0.1');
await once(app,'listening');
const base='http://127.0.0.1:'+app.address().port+'/Historia/';
let browser;
const consoleIssues=[];
function monitor(page) {
  page.on('pageerror',error=>consoleIssues.push(error.message));
  page.on('console',message=>{
    if(message.type()==='error'&&!message.text().includes('ERR_INTERNET_DISCONNECTED'))consoleIssues.push([message.text(),message.location().url]);
  });
}
const nav=(id,event)=>base+'?n='+id+(event?'&e='+event:'');
const waitText=(p,selector,text)=>p.locator(selector).filter({hasText:text}).first().waitFor();
const clickTab=(p,text)=>p.getByRole('navigation',{name:/Secções da narrativa|Story sections/}).getByRole('button',{name:text,exact:true}).click();
const ok=label=>console.log('✓ '+label);
const sea='expansao-maritima-portuguesa';
const space='corrida-espacial';
try {
  browser=await chromium.launch(process.env.HISTORIA_CHROMIUM?{executablePath:process.env.HISTORIA_CHROMIUM}:{});
  const context=await browser.newContext({viewport:{width:1440,height:950},acceptDownloads:true});
  const page=await context.newPage();
  monitor(page);
  await page.goto(base);
  await page.locator('.card').last().waitFor();
  assert.equal(await page.locator('.card').count(),catalog.stories.length);
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await page.locator('#search').fill('REvolucao');
  assert.equal(await page.locator('.card').count(),catalog.stories.filter(item=>
    normal([item.title,item.summary,...item.regions,...item.themes].flatMap(Object.values).join(' ')).includes('revolucao')).length);
  await page.locator('#search').clear();
  for(const [filter,value,key] of [['Região','África','regions'],['Tema','Guerra Fria','themes']]){
    const select=page.getByRole('combobox',{name:filter,exact:true});
    await select.selectOption(value);
    assert.equal(await page.locator('.card').count(),catalog.stories.filter(item=>item[key].some(label=>label.pt===value)).length);
    await select.selectOption('');
  }
  await page.getByRole('combobox',{name:'Período'}).selectOption('1900 em diante');
  assert.equal(await page.locator('.card').count(),catalog.stories.filter(item=>item.end>=1900).length);
  await page.getByRole('combobox',{name:'Período'}).selectOption('');
  await page.getByRole('button',{name:'Switch to English'}).focus();
  await page.keyboard.press('Enter');
  await waitText(page,'h1','Explore the past.');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await page.getByRole('button',{name:'Mudar para português'}).click();
  await waitText(page,'h1','Explora o passado.');
  ok('catalogue, search, filters, keyboard and language');

  for(const item of catalog.stories){
    await page.goto(base);
    await page.locator('.card[href="./?n='+item.id+'"]').click();
    await waitText(page,'h1',item.title.pt);
    assert.equal(new URL(page.url()).searchParams.get('n'),item.id);
  }
  await page.goto(nav(sea,'calecute-1498'));
  await waitText(page,'[data-event-detail] h3','A armada chega a Calecute');
  assert.match(await page.getByRole('link',{name:'Endereço permanente'}).getAttribute('href'),/&e=calecute-1498/);
  await page.getByRole('button',{name:'Aumentar ampliação'}).press('Enter');
  assert.match(await page.locator('.timeline-stage').getAttribute('style'),/200%/);
  await page.getByRole('combobox',{name:'Categoria'}).selectOption('escravatura');
  assert.equal(await page.locator('.event-mark').count(),1);
  await page.getByRole('combobox',{name:'Categoria'}).selectOption('');
  await page.getByRole('combobox',{name:'Período'}).selectOption('fortes');
  assert.equal(await page.locator('.event-mark').count(),4);
  await clickTab(page,'Geografia');
  await page.locator('.map-land').first().waitFor();
  await page.getByRole('combobox',{name:'Rota'}).selectOption('rota-cabo');
  assert.equal(await page.locator('.map-route').count(),1);
  await page.getByRole('combobox',{name:'Localização'}).selectOption('calecute');
  await page.getByRole('button',{name:'Aproximar mapa'}).click();
  await page.getByRole('button',{name:'Este',exact:true}).click();
  assert.notEqual(await page.locator('.map-svg').getAttribute('viewBox'),'0 0 720 360');
  const point=page.locator('.map-svg').getByRole('button',{name:'Calecute',exact:true});
  await point.press('Enter');
  assert.equal(await point.getAttribute('aria-pressed'),'true');
  await page.locator('.story-body').getByRole('button',{name:'A armada chega a Calecute'}).first().click();
  await waitText(page,'[data-event-detail] h3','A armada chega a Calecute');
  await clickTab(page,'Entidades');
  await waitText(page,'h3','Vasco da Gama');
  await clickTab(page,'Contexto');
  await waitText(page,'h3','Ler os testemunhos');
  await clickTab(page,'Documentos');
  await waitText(page,'figcaption','Saleiro');
  await clickTab(page,'Visita guiada');
  await page.getByRole('button',{name:'Seguinte →'}).click();
  await waitText(page,'.story-body h3','Comércio e violência');
  await page.getByRole('button',{name:'← Anterior'}).click();
  await waitText(page,'.story-body h3','Começar no estreito');
  ok('stable links, timeline, map, people, context, sources and tour');

  await page.goto(nav('revolucao-industrial'));
  await clickTab(page,'Indicadores');
  await waitText(page,'.story-body h3','Manchester');
  assert.equal(await page.locator('tbody .bar').count(),6);
  assert.deepEqual(await page.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[Number(row.querySelector('th').innerText),Number(row.querySelector('td').innerText.replace(/[^0-9]/g,''))])),[[1801,68854],[1811,81989],[1821,113375],[1831,163770],[1841,216115],[1851,288033]]);
  assert.equal(await page.locator('.story-body article .chip').innerText(),'Estimativa');
  await page.goto(nav(space,'apollo-11'));
  await waitText(page,'[data-event-detail] h3','Apollo 11 aluna');
  await clickTab(page,'Indicadores');
  await waitText(page,'table','Salyut 1');
  ok('quantitative bars and programme comparison');

  for(const [width,height,mobile] of [[360,740,true],[768,1024,true],[1280,800,false]]) {
    const device=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
    const p=await device.newPage();
    monitor(p);
    await p.goto(base);
    const first=p.locator('.card').first();
    await first.waitFor();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(mobile)await first.tap();else await first.click();
    await clickTab(p,'Cronologia');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await device.close();
  }
  ok('touch at 360 and 768 pixels, desktop at 1280 pixels');

  await page.goto(base+'?editor');
  await waitText(page,'h1','Editor de narrativas');
  const summary=title=>page.locator('.editor > details').filter({has:page.locator('summary').filter({hasText:new RegExp('^'+title+'$')})});
  const open=async title=>{const node=summary(title);if(await node.getAttribute('open')===null)await node.locator('summary').click();return node;};
  const fill=async(path,value)=>page.locator('label[title="'+path+'"]').locator('input,textarea').first().fill(String(value));
  const select=async(path,value)=>{const field=page.locator('label[title="'+path+'"] select').first();await field.focus();await field.selectOption(value);};
  const two=async(path,pt,en)=>{await fill(path+'.pt',pt);await fill(path+'.en',en);};
  const add=async(node,name)=>node.getByRole('button',{name:'Acrescentar '+name,exact:true}).first().click();
  await fill('narrative.id','teste-editor');
  await two('narrative.title','Narrativa de teste','Test story');
  await two('narrative.summary','Resumo local','Local summary');
  await two('narrative.scope','Âmbito local','Local scope');
  await add(summary('Metadados'),'Regiões');await two('narrative.regions[0]','Europa','Europe');
  await add(summary('Metadados'),'Temas');await two('narrative.themes[0]','Teste','Test');
  const periods=await open('Períodos');await add(periods,'Períodos');
  await fill('narrative.periods[0].id','periodo');await two('narrative.periods[0].title','Período','Period');
  await fill('narrative.periods[0].start',1900);await fill('narrative.periods[0].end',1901);
  const categories=await open('Categorias');await add(categories,'Categorias');
  await fill('narrative.categories[0].id','cat');await two('narrative.categories[0].title','Categoria','Category');
  const sources=await open('Fontes');await add(sources,'Fontes');
  await fill('narrative.sources[0].id','fonte');await fill('narrative.sources[0].title','Fonte de exemplo');
  await fill('narrative.sources[0].publisher','Historia');await fill('narrative.sources[0].url','https://example.com');
  const pic=await readFile('web/art/hero.webp');
  await page.locator('input[type=file][accept*=".webp"]').setInputFiles({name:'teste.webp',mimeType:'image/webp',buffer:pic});
  await waitText(page,'.notice','Ficheiro acrescentado');
  await page.locator('[data-file="teste.webp"]').waitFor();
  const resources=await open('Recursos');await add(resources,'Recursos');
  await fill('narrative.resources[0].id','capa');await two('narrative.resources[0].title','A capa','Cover');
  await two('narrative.resources[0].description','Imagem de teste','Test image');
  await fill('narrative.resources[0].creator','Historia');await fill('narrative.resources[0].credit','Historia');
  await fill('narrative.resources[0].license','Test');
  await resources.getByRole('button',{name:'Definir Ficheiro local',exact:true}).click();
  await select('narrative.resources[0].file','teste.webp');
  await add(resources,'Fontes');await select('narrative.resources[0].sources[0]','fonte');
  await select('narrative.cover','capa');
  const events=await open('Acontecimentos');await add(events,'Acontecimentos');
  await fill('narrative.events[0].id','evento');await two('narrative.events[0].title','Um acontecimento','An event');
  await two('narrative.events[0].body','Texto inicial','Initial text');
  await two('narrative.events[0].body','Texto revisto','Revised text');
  await fill('narrative.events[0].start.year',1900);await select('narrative.events[0].category','cat');
  await add(events,'Fontes');await select('narrative.events[0].sources[0]','fonte');
  await page.getByRole('button',{name:'Guardar rascunho'}).click();
  await waitText(page,'.notice','Rascunho guardado');
  await page.getByRole('button',{name:'Pré-visualizar',exact:true}).click();
  await waitText(page,'.story-hero h1','Narrativa de teste');
  await clickTab(page,'Cronologia');
  await waitText(page,'[data-event-detail]','Texto revisto');
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Exportar pacote'}).click();
  const download=await downloadPromise;
  const saved=await readFile(await download.path());
  const pack=JSON.parse(saved);
  assert.deepEqual(validatePackage(pack),[]);
  assert.equal(pack.narrative.events[0].body.en,'Revised text');
  page.on('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Novo',exact:true}).click();
  const imports=page.locator('input[accept=".json,application/json"]');
  await imports.setInputFiles({name:'exportado.historia.json',mimeType:'application/json',buffer:saved});
  await waitText(page,'.notice','Pacote importado');
  assert.equal(await page.locator('label[title="narrative.title.pt"] input').inputValue(),'Narrativa de teste');
  pack.narrative.sources[0].url='javascript:void(0)';
  await imports.setInputFiles({name:'invalido.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});
  await waitText(page,'.notice','Importação rejeitada');
  assert.equal(await page.locator('label[title="narrative.title.pt"] input').inputValue(),'Narrativa de teste');
  ok('editor creation, change, save, real preview, export, import and rejection');

  const state=await context.storageState({indexedDB:true});
  const rounds=Number(process.env.HISTORIA_UPDATE_ROUNDS??1);
  assert.ok(Number.isSafeInteger(rounds)&&rounds>0);
  for(let i=1;i<=rounds;i++) {
    const start=performance.now();
    if(i===1)await testUpdate(context,page);
    else {
      await build({packages:packs,output,commit:'browser-first'});
      const fresh=await browser.newContext({storageState:state});
      const tab=await fresh.newPage();
      monitor(tab);
      await tab.goto(base);
      await tab.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await testUpdate(fresh,tab);
    }
    console.log('Update '+i+'/'+rounds+' OK '+Math.round(performance.now()-start)+' ms');
  }
  ok('no relevant console errors or uncaught exceptions');
}catch(error){
  if(consoleIssues.length)console.error('Browser console:',consoleIssues);
  throw error;
}finally{
  await browser?.close();
  app.close();
  await rm(temp,{recursive:true,force:true});
}

async function testUpdate(context,page) {
  await page.goto(nav(space,'apollo-11'));
  await page.getByRole('button',{name:'Guardar para offline'}).click();
  await waitText(page,'.story-hero [role=status]','Disponível offline');
  await context.setOffline(true);
  await page.reload();
  await waitText(page,'[data-event-detail] h3','Apollo 11 aluna');
  await clickTab(page,'Geografia');
  await page.locator('.map-land').first().waitFor();
  await clickTab(page,'Documentos');
  await page.locator('figure img').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('figure img')].some(img=>img.complete&&img.naturalWidth>0));
  const draftSaved=p=>p.waitForFunction(()=>document.querySelector('label[title="narrative.title.pt"] input')?.value==='Narrativa de teste');
  await page.goto(base+'?editor');
  await draftSaved(page);
  await context.setOffline(false);
  ok('cached shell, documents, map and editor draft offline');

  const other=await context.newPage();
  monitor(other);
  await other.goto(base);
  await other.locator('.card').first().waitFor();
  const title=page.locator('label[title="narrative.title.pt"] input');
  await title.fill('Alteração por guardar');
  const synthetic=await example();
  const spaceUpdate=structuredClone(packs.find(item=>item.pack.narrative.id===space));
  spaceUpdate.revision='0123456789ac';
  spaceUpdate.pack.narrative.summary.pt+=' Revisão de teste.';
  const edited=[...packs.filter(item=>item.pack.narrative.id!==space),spaceUpdate,{pack:synthetic,revision:'0123456789ab'}];
  await build({packages:edited,output,commit:'browser-update'});
  const registration=await page.evaluateHandle(()=>navigator.serviceWorker.ready);
  await registration.evaluate(reg=>reg.update());
  // Playwright 1.58 polls the predicate's immediate result. A Promise is
  // truthy even when its eventual value is false.
  await page.waitForFunction(reg=>reg.waiting?.state==='installed',registration);
  await other.locator('aside[role=status]').waitFor();
  await page.locator('aside[role=status]').waitFor();
  assert.equal(await other.locator('.card').count(),catalog.stories.length);
  assert.equal(await title.inputValue(),'Alteração por guardar');
  await other.close();
  // Observe from the same origin, outside the worker scope. A new Historia
  // navigation here could itself keep the old worker alive indefinitely.
  const observer=await context.newPage();
  const outside=new URL('/observer',base).href;
  await observer.route(outside,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await observer.goto(outside);
  const observed=await observer.evaluateHandle(scope=>navigator.serviceWorker.getRegistration(scope),base);
  const candidate=await observer.waitForFunction(reg=>reg.waiting,observed);
  assert.equal(await candidate.evaluate(worker=>worker.state),'installed');
  await page.close();
  await observer.waitForFunction(worker=>worker.state==='activated',candidate);
  await observer.close();
  const updated=await context.newPage();
  monitor(updated);
  await updated.goto(base);
  await updated.waitForFunction(count=>document.querySelectorAll('.card').length===count,catalog.stories.length+1);
  const current=await updated.evaluate(async()=>({
    controlled:Boolean(navigator.serviceWorker.controller),
    url:document.querySelector('script[type=module]').src,
    version:await (await fetch('./version.json')).json()
  }));
  assert.ok(current.controlled);
  assert.equal(current.url,base+'releases/'+current.version.generation+'/app.js');
  assert.equal(current.version.commit,'browser-update');
  await updated.goto(nav(synthetic.narrative.id,'d1'));
  await waitText(updated,'[data-event-detail]','4 a.E.C.');
  assert.equal(await updated.locator('.event-mark').count(),3);
  const marks=await updated.locator('.event-mark').evaluateAll(nodes=>nodes.slice(0,2).map(n=>n.style.top));
  assert.notEqual(marks[0],marks[1]);
  await clickTab(updated,'Geografia');
  for(const [year,kind] of [['-2','approximate'],['1','documented'],['10','contemporary']]){
    await updated.getByRole('combobox',{name:'Fronteiras por ano'}).selectOption(year);
    assert.equal(await updated.locator('.map-territory.'+kind).count(),1);
  }
  async function checkApollo(revision) {
    await updated.goto(nav(space,'apollo-11'));
    await waitText(updated,'[data-event-detail] h3','Apollo 11 aluna');
    // Rendering the title can precede requests for lazy illustrations.
    // Finish and verify those requests before changing the network state.
    const images=await updated.locator('main img').evaluateAll(async nodes=>{
      await Promise.all(nodes.map(img=>{img.loading='eager';return img.decode();}));
      return nodes.map(img=>img.src);
    });
    assert.ok(images.some(url=>url.endsWith('/aldrin.webp')));
    assert.ok(images.every(url=>url.includes('/'+revision+'/assets/')));
  }
  const archived=catalog.stories.find(item=>item.id===space).revision;
  await context.setOffline(true);
  await checkApollo(archived);
  await context.setOffline(false);
  await checkApollo(spaceUpdate.revision);
  assert.ok(await updated.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/0123456789ac/narrative.json'))));
  await context.setOffline(true);
  await checkApollo(archived);
  await updated.goto(base+'?editor');
  await draftSaved(updated);
  await context.setOffline(false);
  ok('update, archived offline story, draft preservation and independent synthetic story');
  assert.deepEqual(consoleIssues,[]);
  await context.close();
}
