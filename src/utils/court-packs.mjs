// Build-side only. GitHub Pages serves these as ordinary binary files, so
// there is no dependency on a particular HTTP Content-Encoding or worker.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { modelSources } from '../scripts/mountain-world/model-downloads.ts';

const folder=join(process.cwd(),'public','world','blender');
// Only reuse images identical to their standalone sources. An edit to
// either version automatically restores the independent URL for that file.
export function identicalPrints(glb,read){
  const end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.subarray(20,end).toString('utf8'));
  const names=[];
  for(const image of doc.images??[]){
    if(!/^[a-z0-9-]+$/.test(image.name)||image.mimeType!=='image/webp')continue;
    const view=doc.bufferViews?.[image.bufferView];
    if(!view||view.buffer!==0)continue;
    const file=image.name+'.webp';
    const start=end+8+(view.byteOffset??0);
    const bytes=glb.subarray(start,start+view.byteLength);
    if(read(file)?.equals(bytes))names.push(file);
  }
  return names;
}
export const gardenPrints=identicalPrints(readFileSync(join(folder,modelSources.garden)),file=>{
  const path=join(folder,'..',file);
  return existsSync(path)?readFileSync(path):undefined;
});
export const courtPacks=Object.entries(modelSources).map(([name,file])=>{
  const data=readFileSync(join(folder,file));
  const hash=createHash('sha256').update(data).digest('hex').slice(0,16);
  return {name,file,part:name+'-'+hash};
});

export const courtPackIndex=Object.fromEntries(courtPacks.map(({name,part})=>[name,part]));

export function packCourtModel(part) {
  const entry=courtPacks.find(item=>item.part===part);
  if(!entry)throw new Error('Unknown courtyard model');
  return gzipSync(readFileSync(join(folder,entry.file)),{level:9});
}
