import {readFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {fileMatches,MAX_FILE} from '../web/model.js';
const path=process.argv[2];
if(!path)throw Error('Usage: node scripts/asset-entry.mjs FILE');
const name=basename(path);
const bytes=await readFile(path);
if(!/^[a-z0-9][a-z0-9-]{0,100}\.(?:jpe?g|png|webp|pdf)$/.test(name)||bytes.length>MAX_FILE||!fileMatches(name,bytes))throw Error('Invalid file: '+name);
console.log(JSON.stringify({name,base64:bytes.toString('base64')}));
