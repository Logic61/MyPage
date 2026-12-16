/** Read-only check of the deployable pages. Run after npm run build. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';

const folder=path.resolve('dist'), home=new URL('https://logic61.github.io/MyPage/');
function local(href){
  const url=new URL(href,home);
  assert.equal(url.origin,home.origin,'An expected local asset left the site '+url);
  const pathname=decodeURIComponent(url.pathname);
  assert.ok(pathname.startsWith(home.pathname),pathname);
  const file=path.resolve(folder,pathname.slice(home.pathname.length));
  assert.ok(file.startsWith(folder+path.sep)||file===folder);
  assert.ok(fs.existsSync(file),file);
  if(!fs.statSync(file).isDirectory())return file;
  const index=path.join(file,'index.html');assert.ok(fs.existsSync(index),index);return index;
}
function html(href){return load(fs.readFileSync(local(href),'utf8'));}
let original;
for(const lang of ['','en/']){
  const base=home.pathname+lang;
  for(let i=1;i<=6;i++){
    local(home.pathname+'world/music/chopin-'+i+'.webp');
    local(home.pathname+'world/music/etude-'+i+'.webp');
  }
  const root=html(base),studio=html(base+'studio/'),letters=html(base+'letters/');
  assert.equal(root('[data-return-day]:not([hidden])').length,0);
  assert.equal(root('dialog[data-impression]').length,1);
  assert.equal(root('[data-impression-view][src]').length,0,'Do not request a photograph on the cover');
  assert.equal(root('[data-show-slide]').length,1);
  const ledger=new Map(JSON.parse(letters('main[data-entries]').attr('data-entries')).map(([key,...row])=>[key,row]));
  if(!lang)original=ledger;
  assert.equal(ledger.get('')[0],'MyPage/guestbook/');
  for(const doc of [root,studio]){
    assert.equal(doc('[data-cabinet]').length,1);
    assert.equal(doc('[data-turn-print]').length,1);
    assert.equal(doc('iframe[src],script[src^="https://giscus.app"]').length,0,'External content requires a gesture');
    for(const a of doc('[data-join-post]'))local(doc(a).attr('href'));
    for(const img of doc('[data-music-sheet]'))local(doc(img).attr('data-music-sheet'));
    for(const tab of doc('.cabinet-rail [data-turn]')){
      const id=doc(tab).attr('data-turn');
      assert.equal(doc('[data-leaf="'+id+'"]').length,1,id);
    }
    const ids=doc('[data-film]').toArray().map(el=>doc(el).attr('data-film'));
    assert.ok(ids.length>=6&&ids.every(id=>/^BV[0-9A-Za-z]{10}$/.test(id)));
    assert.equal(ids.length,new Set(ids).size,'Duplicate recording');
  }
  const archive=root('[data-world-article]').toArray(), journeys=JSON.parse(studio('[data-travel-data]').text());
  for(const anchor of studio('[data-join-post][href*="#drawing-"]')){
    const jump=studio(anchor),id=jump.attr('data-join-post'),target=jump.attr('href').split('#')[1];
    const post=archive.find(item=>root(item).attr('data-post-id')===id);
    assert.ok(post,'The workbench should open a published manuscript '+id);
    for(const attr of ['href','data-manuscript']){
      const body=fs.readFileSync(local(root(post).attr(attr)),'utf8');
      assert.equal(body.split('id="'+target+'"').length,2,'Missing or ambiguous '+attr+' #'+target);
      if(target==='drawing-butterfly')assert.ok(body.includes('data-second-route'),'Rebuild the network diagrams in '+attr);
    }
  }
  const byId=new Set(archive.map(a=>root(a).attr('data-post-id')));
  const text=JSON.parse(fs.readFileSync(local(base+'api/passages.json'),'utf8'));
  const available=new Map(text);
  const essay='数学随笔/数学随笔12',autumn='诗词/秋月人间';
  const snow='诗词/雪词';
  if(available.has(snow)){
    const link=archive.find(a=>root(a).attr('data-post-id')===snow);
    const article=load(fs.readFileSync(local(root(link).attr('href')),'utf8'));
    assert.equal(article('.article-paths a').first().attr('href'),base+'#walk/snow','The winter walk starts on the correct language cover');
  }
  if(available.has(essay)){
    assert.equal(root('[data-atlas] [data-world-destination="tiles"]').length,1,'Show a way to the pavilion');
    assert.equal(root('button[data-world-destination="tiles"]').length,1,'List the same route beside the map');
    for(const doc of [root,studio]){
      assert.equal(doc('[data-tray-board] [data-tile]').toArray().map(el=>doc(el).attr('data-tile')).join(''),'abcdefgh');
      assert.equal(doc('[data-visit-tray]').attr('href'),base+'#walk/tiles');
      assert.equal(doc('[data-lab-tiles] [data-join-post]').attr('data-join-post'),essay);
      if(available.has(autumn)){
        const verse=doc('[data-lab-moon] blockquote').text().trim();
        assert.equal(doc('[data-lab-moon] a').attr('data-join-post'),autumn);
        assert.ok(verse&&available.get(autumn).includes(verse),'Moon engraving must return to the published text');
      }
    }
  }
  const novel='小说/幻梦';
  if(available.has(novel)){
    const print=studio('[data-keys-dream] blockquote').clone();
    print.find('a').remove();
    const quote=print.text().trim();
    assert.ok(quote.length>14&&available.get(novel).some(line=>line.includes(quote)),'Use the original passage in this language');
    assert.equal(studio('[data-keys-dream] [data-join-post]').attr('data-join-post'),novel);
    const story=archive.find(item=>root(item).attr('data-post-id')===novel);
    assert.ok(fs.readFileSync(local(root(story).attr('href')),'utf8').includes('#cabinet/piano/dream'));
  }
  assert.equal(available.size,text.length,'Each searchable article occurs once');
  assert.deepEqual(new Set(available.keys()),byId,'Search only published works, in this language');
  for(const [id,lines] of available){
    assert.ok(Array.isArray(lines)&&lines.every(line=>typeof line==='string'),id);
    assert.ok(!lines.some(line=>/<!--|<mjx-container|<path id="MJX-|<script\b/i.test(line)),id);
  }
  const verses=JSON.parse(root('[data-gate-verses]').attr('data-gate-verses'));
  for(const verse of verses){
    assert.ok(text.some(([,lines])=>lines.join(' ').includes(verse.text.replaceAll('\n',' '))),verse.title);
  }
  if(available.has('诗词/临江仙闻有灯光秀在湖畔'))assert.ok(verses.some(v=>v.key==='moon'),'Moon verse missing');
  if(available.has('诗词/雪词'))assert.ok(available.get('诗词/雪词').join(' ').includes(lang?'pines have gone white':'负雪堪栖否'));
  console.log(lang||'zh/',text.length,'published manuscripts,',text.reduce((n,[,lines])=>n+lines.length,0),'searchable passages');
  let comments=0,photos=0,plates=0,formulae=0;
  assert.ok(archive.length>0);
  assert.equal(ledger.size,archive.length+1,'Include only published entries and the guestbook');
  for(const anchor of archive){
    const row=root(anchor),id=row.attr('data-post-id');
    const file=local(row.attr('href'));
    local(row.attr('data-manuscript'));
    const record=ledger.get(id);assert.ok(record,id);
    assert.equal(local(record[2]),file,'Backlink '+id);
    assert.equal(record[0],original.get(id)[0],'Discussion shared by both editions '+id);
    if(record[1]==='0'){
      ++comments;
      assert.match(record[0],/^\d{4}\/\d\d\/\d\d\/.+\/$/);
    }
    const article=fs.readFileSync(file,'utf8');
    const paper=fs.readFileSync(local(row.attr('data-manuscript')),'utf8');
    const count=(s,pattern)=>(s.match(pattern)??[]).length;
    if(id===essay){
      for(const source of [article,paper]){
        const $=load(source);
        assert.equal($('.ink-parity summary').length,1,'Build the interactive margin '+file);
        assert.equal($('.ink-parity .slip-grid').text(),'abcdefgh');
        assert.equal($('.ink-parity').prev().prop('tagName'),'H4');
        assert.equal($('.ink-parity .slip-count .in-motion').text(),lang?'N = 2 · even':'N = 2 · 偶');
      }
      assert.ok(article.includes('#cabinet/study/tiles'));
    }
    const figures=count(article,/<figure [^>]*\bdata-ink-figure=/g);
    assert.equal(count(paper,/<figure [^>]*\bdata-ink-figure=/g),figures,'Diagrams in both readers '+file);
    plates+=figures;
    assert.doesNotMatch(paper,/<g [^>]*data-mml-node="merror"|class="mathjax-error"|&#x3C;0xE2>&#x3C;0x89>/,file);
    const total=count(paper,/<mjx-container\b/g);
    const titled=count(paper,/<mjx-container\b[^>]*>\s*<svg [^>]*\baria-label="[^"]+"/g);
    assert.equal(titled,total,'Missing original TeX in '+file);
    formulae+=total;
    assert.ok(article.includes('data-letterbox'),file);
    assert.ok(article.includes('continue-post'),file);
    for(const [,target] of article.matchAll(/href="([^"]+\/studio\/#cabinet\/[^"]+)"/g)){
      local(target);
      const [,page]=target.split('#cabinet/');
      assert.equal(studio('[data-leaf="'+page.split('/')[0]+'"]').length,1,page);
    }
  }
  for(const entry of journeys){
    if(!entry.original)assert.ok(byId.has(entry.id),entry.id);
    local(entry.href);
    assert.ok(entry.shots.length);
    for(const line of entry.shots){
      assert.ok(line.alt?.trim(),entry.id);local(line.src);local(line.thumb);photos++;
      if(line.poolLine){
        assert.equal(entry.key,'garden');
        assert.match(line.src,/5d55c2d86f53c3369462e74577d2ece3/);
        local(home.pathname+'world/garden-hour.webp');
        assert.ok(html(entry.href)('.article-body').text().includes(line.poolLine.replaceAll("'","’")),entry.id+' missing quotation');
      }
    }
  }
  const {prints,packs,handsetPrints,gardenPrints}=JSON.parse(root('#mountain-world-config').text());
  for(const [file,alternate] of Object.entries(handsetPrints)){
    local(home.pathname+'world/'+file);
    local(home.pathname+'world/'+alternate);
  }
  for(const [file,size] of Object.entries(gardenPrints)){
    local(home.pathname+'world/'+file);
    assert.equal(size>0,Boolean(handsetPrints[file]),file);
  }
  const models=new Map(fs.readdirSync(path.join(folder,'world/blender')).filter(file=>file.endsWith('.glb')).map(file=>{
    const body=fs.readFileSync(local(home.pathname+'world/blender/'+file));
    return [createHash('sha256').update(body).digest('hex').slice(0,16),body];
  }));
  let packedSize=0,sourceSize=0;
  assert.equal(Object.keys(packs).length,models.size);
  for(const [name,part]of Object.entries(packs)){
    assert.ok(part.startsWith(name+'-'));
    const digest=part.slice(name.length+1),glb=models.get(digest);
    const compressed=fs.readFileSync(local(home.pathname+'world/blender/packs/'+part+'.bin'));
    assert.ok(glb&&glb.equals(gunzipSync(compressed)),part);
    models.delete(digest);
    packedSize+=compressed.length;sourceSize+=glb.length;
  }
  assert.equal(models.size,0);
  if(!lang)console.log('GLB transport',packedSize,'bytes for',sourceSize,'source bytes');
  for(const print of prints){
    local(print.src);
    const journey=journeys.find(item=>item.key===print.key);
    assert.ok(journey?.shots[print.index],print.key);
    if(journey.shots.some(s=>s.poolLine))assert.ok(journey.shots[print.index].poolLine);
  }
  console.log(lang?'en':'zh',archive.length,'posts,',comments,'original discussion paths,',photos,'photos,',prints.length,'prints,',plates,'diagrams and',formulae,'labelled formulae');
}
for(const plate of ['dawn','dusk','day','night','mist','snow','snow-dark','rain','rain-dark']){
  for(const crop of ['','-n'])local(home.pathname+'world/approach/'+plate+crop+'.webp');
}
local(home.pathname+'world/return-print.webp');
for(const size of ['','-small'])for(const plate of ['night','day'])local(home.pathname+'world/sliding/'+plate+size+'.webp');
const assets=fs.readdirSync(path.join(folder,'_astro'));
for(const prefix of ['cloudrest-title.','gate-400.','gate-700.'])
  assert.ok(assets.some(file=>file.startsWith(prefix)&&/\.woff2?$/.test(file)),'Missing entry lettering '+prefix);
for(const object of ['magic-lantern','piano','tea-room','daylight'])local(home.pathname+'world/music/'+object+'.webp');
const samples=fs.readdirSync(path.join(folder,'world/music/salamander')).filter(file=>/\.(?:mp3|ogg|m4a)$/.test(file));
assert.ok(samples.length>=30,'Missing piano samples');
local(home.pathname+'world/music/huaxu.webp');
local(home.pathname+'world/music/bwv-846.pdf');
local(home.pathname+'world/music/flemish/CC0.txt');
for(let pitch=36;pitch<=84;pitch+=2){
  const name=['C','D','E','Fs','Gs','As'][(pitch%12)/2]+(Math.floor(pitch/12)-1)+'.mp3';
  local(home.pathname+'world/music/flemish/'+name);
}
console.log('All local paths resolved, including '+samples.length+' piano and 25 harpsichord samples.');
