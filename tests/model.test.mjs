import assert from 'node:assert/strict';
import {mkdtemp,writeFile,cp,rm,mkdir,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {absoluteYear,dateNumber,readPackage,safeURL,validatePackage} from '../web/model.js';
import {build,catalogue,discover} from '../scripts/build.mjs';
import {example} from './fixture.mjs';

test('all official packages validate and appear exactly once in the catalogue',async()=>{
  const packages=await discover();
  const entries=(await readdir('content',{withFileTypes:true})).filter(item=>item.isDirectory()&&!item.name.startsWith('.'));
  assert.deepEqual(packages.map(({pack})=>pack.narrative.id).sort(),entries.map(item=>item.name).sort());
  const out=await mkdtemp(join(tmpdir(),'historia-unit-'));
  try{
    await build({packages,output:join(out,'site'),commit:'test-head'});
    const cat=JSON.parse(await readFile(join(out,'site/catalog.json'),'utf8'));
    assert.deepEqual(cat,catalogue(packages));
    for(const item of cat.stories){
      assert.ok((await readFile(join(out,'site',item.cover))).length>100);
      assert.equal(JSON.parse(await readFile(join(out,'site',item.manifest),'utf8')).id,item.id);
    }
    assert.equal(JSON.parse(await readFile(join(out,'site/version.json'),'utf8')).commit,'test-head');
    assert.equal(JSON.parse(await readFile(join(out,'site/schema/package-v1.json'),'utf8')).type,'object');
  }finally{await rm(out,{recursive:true,force:true});}
});

test('new compatible package is discovered without code changes and preserves existing entries',async()=>{
  const root=await mkdtemp(join(tmpdir(),'historia-discovery-'));
  try{
    const input=join(root,'content');
    await cp('content',input,{recursive:true});
    const before=catalogue(await discover(input));
    const pack=await example();
    const folder=join(input,pack.narrative.id);
    await mkdir(folder);
    await writeFile(join(folder,'package.json'),JSON.stringify(pack));
    const after=catalogue(await discover(input));
    assert.equal(after.stories.length,before.stories.length+1);
    assert.deepEqual(after.stories.filter(story=>story.id!==pack.narrative.id),before.stories);
    pack.narrative.events[0].sources=['undefined-source'];
    await writeFile(join(folder,'package.json'),JSON.stringify(pack));
    await assert.rejects(discover(input),/undefined-source/);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('overlapping BCE intervals, imaginary dates and year zero',async()=>{
  const pack=await example();
  assert.deepEqual(validatePackage(pack),[]);
  assert.equal(absoluteYear(-1),0);
  assert.equal(absoluteYear(1),1);
  assert.ok(dateNumber({year:-1,month:12,day:31})<dateNumber({year:1}));
  pack.narrative.events[0].start={year:-4,month:2,day:30};
  assert.match(validatePackage(pack).join('\n'),/invalid date/);
  pack.narrative.events[0].start={year:0};
  assert.match(validatePackage(pack).join('\n'),/not: 0/);
});

test('import rejects non-HTTPS sources, unknown fields, unsafe paths and false media types',async()=>{
  const pack=await example();
  assert.equal(safeURL('https://example.com'), 'https://example.com/');
  for(const url of ['javascript:void(0)','data:text/plain,test','https://foo@example.com','//example.com'])assert.equal(safeURL(url),null);
  pack.narrative.sources[0].url='javascript:void(0)';
  await assert.rejects(readPackage(new Blob([JSON.stringify(pack)])),/HTTPS URL/);
  pack.narrative.sources[0].url='https://example.com/';
  pack.files[0].name='../note.svg';
  assert.match(validatePackage(pack).join('\n'),/pattern/);
  pack.files[0].name=pack.narrative.resources[0].file;
  pack.files[0].base64=btoa('<svg/>');
  assert.match(validatePackage(pack).join('\n'),/invalid media/);
  pack.files[0].base64='a';
  assert.match(validatePackage(pack).join('\n'),/invalid base64/);
  const injected=JSON.parse(JSON.stringify(pack).replace('"version":1','"version":1,"__proto__":{"injected":true}'));
  assert.match(validatePackage(injected).join('\n'),/unknown: __proto__/);
  assert.equal({}.injected,undefined);
});

test('published authoring example is a complete importable package',async()=>{
  const example=new Blob([await readFile('docs/example-package.json')]);
  assert.equal((await readPackage(example)).narrative.id,'exemplo-sintetico');
});
