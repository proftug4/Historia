import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {build,discover} from '../scripts/build.mjs';
import {server} from '../scripts/serve.mjs';

const root=await mkdtemp(join(tmpdir(),'historia-automatic-'));
const output=join(root,'site');
const packages=await discover();
const app=server(output);
let interrupt=false;
app.prependListener('request',(req,res)=>{
  if(interrupt&&req.url.endsWith('/catalog.json'))res.destroy();
});
app.listen(0,'127.0.0.1');
await once(app,'listening');
const base='http://127.0.0.1:'+app.address().port+'/Historia/';
let browser;
try {
  await build({packages:packages.slice(0,3),output,commit:'old'});
  browser=await chromium.launch(process.env.HISTORIA_CHROMIUM?{executablePath:process.env.HISTORIA_CHROMIUM}:{});
  const context=await browser.newContext();
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push([msg.text(),msg.location().url]);});
  await page.goto(base);
  await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelectorAll('.card').length===3);
  await page.reload();
  await page.locator('.card').first().waitFor();
  assert.equal(await page.locator('.card').count(),3);
  await build({packages,output,commit:'latest'});
  interrupt=true;
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready;
    reg.addEventListener('updatefound',()=>{window.candidate=reg.installing;},{once:true});
    await reg.update();
  });
  await page.waitForFunction(()=>window.candidate?.state==='redundant');
  assert.equal(await page.evaluate(async()=>!!(await navigator.serviceWorker.ready).waiting),false);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===3);
  console.log('✓ failed install leaves old catalogue available offline');
  interrupt=false;
  let navigations=0;
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations++;});
  await context.setOffline(false);
  await page.waitForFunction(count=>document.querySelectorAll('.card').length===count,packages.length);
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready;
    await reg.update();
    await reg.update();
  });
  assert.equal(navigations,1);
  assert.deepEqual(errors,[]);
  console.log('✓ reconnect upgrades an idle catalogue once across multiple releases');
} finally {
  await browser?.close();
  app.close();
  await rm(root,{recursive:true,force:true});
}
