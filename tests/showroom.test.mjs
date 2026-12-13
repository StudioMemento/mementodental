import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync as file } from 'node:fs';
import { advanceCollection, createState, focusRow, advanceDetail, updateMotion, transition, travel, fling, indexOfRow } from '../src/motion.js';
import { carouselMetrics, oscillation, wrap, wrapRel, detailFrame, hitSlots, heroFrame, nearestSlot, carouselSlot } from '../src/layout.js';
import {gunzipSync} from 'node:zlib';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {artworkFor,createPreloader} from '../src/preload.js';
import {prepareModels,modelOrder,chair,studio,expand,variant} from '../src/pack.js';
await MeshoptDecoder.ready;
const hashes=JSON.parse(file(new URL('./asset-hashes.json',import.meta.url)));
const raw=p=>file(new URL('../site/'+p,import.meta.url));
const read=p=>/\.(glb|rgbe)$/.test(p)?gunzipSync(raw(p+'.bin')):raw(p);
function decodeView(v,b){
 const src=v.extensions?.EXT_meshopt_compression;
 const readView=x=>b.subarray(x.byteOffset||0,(x.byteOffset||0)+x.byteLength);
 if(!src)return readView(v);
 assert.equal(src.count*src.byteStride,v.byteLength);
 const out=Buffer.alloc(v.byteLength);
 MeshoptDecoder.decodeGltfBuffer(out,src.count,src.byteStride,readView(src),src.mode,src.filter);
 return out;
}
const {instruments:items}=JSON.parse(read('assets/catalogo.json'));
const N=items.length;
const done=(state,now=0,reduce=false)=>updateMotion(state,now+2000,.016,reduce);
function glb(path){
  const b=read(path);
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  assert.equal(b.toString('ascii',16,20),'JSON');
  const end=20+b.readUInt32LE(12);
  const model=JSON.parse(b.toString('utf8',20,end));
  assert.equal(model.buffers.length,2);assert.equal(model.buffers[1].extensions.EXT_meshopt_compression.fallback,true);assert.equal(model.buffers[0].uri,undefined);
  assert.equal(b.toString('ascii',end+4,end+7),'BIN');
  assert.equal(end+8+b.readUInt32LE(end),b.length);
  assert.ok(!model.images?.some(image=>image.uri));
  assert.ok(model.scenes[model.scene].nodes.length&&model.meshes.length);
  for(const v of model.bufferViews)assert.ok((v.byteOffset||0)+v.byteLength<=model.buffers[v.buffer].byteLength);
  return model;
}
const isWebp=p=>assert.equal(read(p).toString('ascii',8,12),'WEBP',p);
test('The collection has 11 models, distinct texts and all 33 matching stills',()=>{
 assert.equal(N,11);assert.equal(new Set(items.map(i=>i.id)).size,N);
 const texts=new Set();
 for(const x of items){
   const model=glb(x.model);
   if(x.id==='metz-scissors')assert.ok(model.animations.length);
   for(const p of [x.carouselStill,'assets/light/'+x.id+'.webp','assets/shadows/'+x.id+'.webp'])isWebp(p);
   assert.deepEqual(x.sections.map(s=>s.part),['working-end','grip','profile']);
   for (const sec of x.sections){
     isWebp(sec.still);assert.ok(sec.heading&&sec.label&&sec.copy);
     assert.ok(sec.camera.width>0);texts.add(sec.copy);
   }
 }
 assert.equal(texts.size,33);
});
test('Chair animation, screen, softbox, lightmap and prerender agree',()=>{
 const g=glb('assets/models/station.glb');assert.ok(g.nodes.find(n=>n.name==='DisplayGlass'));
 assert.ok(g.animations[0].channels.length>0);
 isWebp('assets/light/station.webp');isWebp('assets/img/opening-cover.webp');
 const hdr=read('assets/env/studio-softbox.rgbe');
 assert.equal(hdr.length,8+4*hdr.readUInt32LE(0)*hdr.readUInt32LE(4));
 const {w,h,fps,frames}=JSON.parse(file(new URL('../src/intro-frames.json',import.meta.url)));
 const mp4=read('assets/img/opening.mp4');
 assert.equal(mp4.toString('ascii',4,8),'ftyp');
 const table=mp4.indexOf('stsz'); assert.ok(table>0);
 assert.equal(mp4.readUInt32BE(table+12),frames.length); assert.equal(fps,30);
 for(const [x,y,a,b] of frames)assert.ok(x>a/2&&y>b/2&&x+a/2<w&&y+b/2<h);
});
test('Reversing the entrance while moving never enters a product',()=>{
 const s=createState();travel(s,1,1000,0);updateMotion(s,500,.016,false);
 assert.equal(s.p,.5);travel(s,0,500,500);done(s);assert.equal(s.mode,'hero');assert.equal(s.p,0);
 travel(s,1,1000,3000);done(s,3000);assert.equal(s.mode,'carousel');assert.equal(s.p,1);
});
for (const reduced of [true,false]){
 test('Full 11-instrument loop, reduced motion = '+reduced,()=>{
  const s=createState();travel(s,1,0,0);done(s,0,reduced);
  for(let i=0;i<N;i++){
   assert.equal(indexOfRow(s,N),i);transition(s,i,0,N,0,reduced);done(s,0,reduced);
   for(const k of [0,1,2]){
    assert.equal(s.mode,'product');assert.equal(s.k,k);assert.equal(s.tr.i,i);assert.equal(s.presence,0);
    advanceDetail(s,1,N,0,reduced);done(s,0,reduced);
   }
   assert.equal(s.mode,'carousel');assert.equal(s.presence,1);
  }
  assert.equal(indexOfRow(s,N),0);
 });
}
test('Comparing grips, changing to profile, back and wrap preserve the proper item',()=>{
 const s=createState();s.row=10;
 transition(s,10,1,N,0);done(s);transition(s,0,s.k,N,0);
 assert.ok(s.tr.switching);done(s);assert.equal(s.k,1);assert.equal(s.row,11);
 advanceDetail(s,1,N,0);done(s);assert.equal(s.k,2);
 transition(s,s.tr.i,null,N,0);done(s);assert.equal(indexOfRow(s,N),0);
 focusRow(s,s.row-1,400,0);done(s);assert.equal(indexOfRow(s,N),10);
 transition(s,10,0,N,0);done(s);advanceDetail(s,-1,N,0);done(s);assert.equal(indexOfRow(s,N),10);
 assert.equal(s.mode,'carousel');
});
test('A fast swipe remains bounded and the item near the seam is unique',()=>{
 for(const r of [-36.5,-11,-.03,.47,10.76,31]){
  for(const v of [-10,0,10])assert.ok(Math.abs(fling(r,v,60,N)-r)<=3.06);
  for(const it of items.keys())assert.ok(Math.abs(wrapRel(it-r,N))<=N/2);
  assert.equal(wrap(Math.round(r),N),indexOfRow({row:r},N));
 }
});
test('Small, landscape, tablet, desktop and ultrawide viewports',()=>{
 for(const [w,h] of [[320,568],[390,844],[430,932],[568,320],[667,375],[768,1024],[1024,768],[1363,936],[1920,1080],[3440,1440]]){
   const f=detailFrame(w,h,0,h<=455?95:w>h?175:210);
   assert.ok(f.subject.h>80);assert.ok(f.text.y>0);
   assert.ok(f.subject.y+f.subject.h<=h-f.rail.h-f.rail.b);
   assert.ok(f.text.x+f.text.w<=w);
   assert.ok(f.text.y+f.text.h<f.subject.y && f.subject.y+f.subject.h<f.tabY);
   assert.ok(f.centred);
   const main=hitSlots(N,0,w/h,h,0,0).find(a=>a.i===0);
   assert.ok(Math.abs(main.x-w/2)<.01);assert.ok(main.top>0&&main.top+main.h<h);
   assert.ok(heroFrame(w,h).k>0);
 }
});

test('Both tiers reproduce the geometry, joints, animation and desktop details of the V11 masters',()=>{
  let desktopBytes=0,compactBytes=0;
  for(const name of ['station',...items.map(i=>i.id)]){
    const orig=read('assets/models/'+name+'.glb');
    const small=read('assets/mobile/models/'+name+'.glb');
    desktopBytes+=raw('assets/models/'+name+'.glb.bin').length;
    compactBytes+=raw('assets/mobile/models/'+name+'.glb.bin').length;
    const parse=b=>({j:JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),bin:b.subarray(28+b.readUInt32LE(12))});
    const {j,bin}=parse(small),{j:master,bin:base}=parse(orig);
    assert.equal(small.length,small.readUInt32LE(8));
    for(const key of ['nodes','scenes','animations','meshes','accessors','skins','materials'])assert.deepEqual(j[key],master[key]);
    assert.equal(j.bufferViews.length,master.bufferViews.length);
    const images=new Set(j.images.map(x=>x.bufferView));
    const digest=createHash('sha256');
    for(const [index,v] of j.bufferViews.entries()){
      const full=decodeView(master.bufferViews[index],base);
      digest.update(full);
      const compact=decodeView(v,bin);
      if(images.has(index)){
        assert.equal(compact.toString('ascii',8,12),'WEBP');continue;
      }
      assert.equal(Buffer.compare(full,compact),0,name+' buffer view '+index);
    }
    assert.equal(digest.digest('hex'),hashes[name],name);
    isWebp('assets/mobile/light/'+name+'.webp');
    if(name!=='station')isWebp('assets/mobile/carrellata/'+name+'.webp');
  }
  assert.ok(desktopBytes<7900000&&compactBytes<5820000);
  assert.ok(raw(studio+'.bin').length<120000);
  assert.equal(createHash('sha256').update(read(studio)).digest('hex'),hashes.HDR);
});
test('Opening and resting cover retain the same 4:3 gate',async()=>{
  const {plateFrame}=await import('../src/layout.js');
  for(const name of ['opening-cover','workstation']){
    const b=read('assets/img/'+name+'.webp');
    assert.equal(b.toString('ascii',8,12),'WEBP');
    const p=b.indexOf(Buffer.from([0x9d,0x01,0x2a]));
    assert.ok(p>=0);
    assert.equal(b.readUInt16LE(p+3)&16383,1344);
    assert.equal(b.readUInt16LE(p+5)&16383,1008);
  }
  const master=heroFrame(1344,1008,true);
  for(const [w,h] of [[320,568],[667,375],[390,844],[768,1024],[1363,936],[1920,1080],[3440,1440]]){
    const q=plateFrame(w,h),dst=heroFrame(w,h);
    assert.ok(Math.abs(q.width/q.height-4/3)<1e-6);
    for(const a of ['top','left'])assert.ok(Math.abs(q[a]+q.k*master.still[a]-dst.still[a])<1e-6);
  }
});
test('The copy remains inside the centred column at all breakpoints',async()=>{
  const {contentWidth}=await import('../src/layout.js');
  for(const w of [320,375,390,430,480,568,700,768,820,1024,1280,1440,1920,2560,3440]){
    const h=w<550?Math.max(568,w*1.82):Math.max(320,w*.625);
    const width=contentWidth(w,h),f=detailFrame(w,h,0,w<550?200:168);
    assert.ok(width<=1440&&width<=.87*w);
    assert.ok(f.text.x>=(w-width)/2-.001);
    assert.ok(Math.abs(f.text.x*2+f.text.w-w)<.001);
    assert.ok(f.text.y+f.text.h<f.subject.y);
  }
});
test('The row leans only as the viewer crosses the actual display',()=>{
 for(const [w,h] of [[320,568],[430,932],[812,375],[1024,768],[1600,900],[3440,1440]]){
   const angles=Array.from({length:51},(_,j)=>carouselSlot(0,w/h,0,0,h,j/50).roll);
   assert.ok(Math.abs(angles[0]-Math.PI/30)<.001);
   assert.ok(angles.at(-1)>angles[0]*2);
   for(let j=1;j<angles.length;j++)assert.ok(angles[j]>=angles[j-1]&&angles[j]-angles[j-1]<.04);
 }
});
test('Taps at both ends follow the tool across columns and the wrap boundary',()=>{
 for(const [w,h] of [[320,568],[390,844],[768,1024],[667,375],[1280,720],[1920,1080],[3440,1440]]){
  for(const row of [-1,0,1,6,10,11,21.14]){
    const slots=hitSlots(N,row,w/h,h,1.3,1);
    for(const slot of slots.filter(s=>Math.abs(s.rel)<1.2)){
      for(const u of [-.49,-.27,0,.32,.49]){
        const x=slot.x+u*slot.length*Math.sin(slot.roll);
        const y=slot.cy+u*slot.length*Math.cos(slot.roll);
        if(x<0||x>w||y<0||y>h)continue;
        assert.equal(nearestSlot(slots,x,y)?.i,slot.i);
      }
    }
   }
 }
 assert.equal(nearestSlot([],12,19),null);
});
test('A complete profile fits between the centred copy and the persistent rail',()=>{
 for(const [w,h] of [[320,568],[390,844],[667,375],[768,1024],[1024,768],[1600,900],[3440,1440]]){
  for(const k of [0,1,2]){
    const f=detailFrame(w,h,0,h>600?138:109,Math.min(34,h*.052),k);
    const {subject:r,text:t}=f;
    const bottom=h-f.rail.b-f.rail.h;
    assert.ok(f.tabY+f.tabs<bottom&&r.y+r.h<=bottom);
    assert.ok(r.x>=0&&r.x+r.w<=w&&r.h>=58);
    assert.equal(f.profile,k===2);assert.equal(f.name,'centre');assert.ok(f.centred);
    assert.ok(Math.abs(t.x+t.w/2-w/2)<.01&&Math.abs(r.x+r.w/2-w/2)<.01);
    assert.ok(t.y+t.h<r.y&&r.y+r.h<f.tabY);
  }
 }
});
test('High-resolution stills have the intended aspect ratios and alpha channel',()=>{
 for(const item of items){
   for(const [j,sec] of item.sections.entries()){
    const b=read(sec.still);
    assert.equal(b.toString('ascii',12,16),'VP8X');
    assert.ok(b[20]&16);
    assert.equal(1+b.readUIntLE(24,3),j===2?2048:1440);
    assert.equal(1+b.readUIntLE(27,3),j===2?512:900);
   }
 }
});

test('A steady rotation takes 35 s and yields to pause, touch, reduced motion and other chapters',()=>{
 assert.equal(lap,35);
 for(const fps of [30,60,90]){
   const s=createState(); transition(s,0,2,N,0,true);done(s);
   for(let i=0;i<lap*fps;i++)advanceTray(s,2000+1000*i/fps,1/fps,false);
   assert.ok(Math.abs(s.spin-2*Math.PI)<1e-8);
   const still=s.spin;
   advanceTray(s,40000,.2,true);advanceTray(s,40100,.3,false,true);
   s.paused=true;advanceTray(s,41000,.4,false);
   assert.equal(s.spin,still);
   transition(s,1,2,N,42000,true);done(s,42000);
   assert.ok(s.paused);assert.equal(s.spin,still);
   s.spinTarget-=1.1;updateMotion(s,45000,.2,true);
   assert.equal(s.spin,still-1.1);
   transition(s,1,1,N,46000,true);done(s,46000);
   advanceTray(s,49000,1,false);assert.equal(s.spin,0);assert.equal(s.paused,false);
 }
});

test('One phase keeps moving before, through and after the glass in both directions',()=>{
 const s=createState();
 s.row=s.rowTarget=10.4;
 const visited=new Set();
 const advance=(time,count)=>{
  for(let n=0;n<count;n++){
   const prev=s.row;
   updateMotion(s,time+n*1000/60,1/60,false);
   advanceCollection(s,1/60);
   assert.ok(s.row>prev&&s.row-prev<=.34/60+.00001);
   assert.equal(s.row,s.rowTarget);
   visited.add(indexOfRow(s,N));
  }
 };
 advance(0,120);assert.ok(Math.abs(s.row-11.08)<1e-8);
 travel(s,1,1600,2000);advance(2000,3660);
 assert.equal(s.mode,'carousel');assert.ok(s.row>22);assert.equal(visited.size,N);
 travel(s,0,1440,63000);advance(63000,100);
 assert.equal(s.mode,'hero');assert.equal(s.p,0);
 assert.ok(s.speed>.28);
});
test('Continuous travel is independent of frame rate. A manual selection takes priority',()=>{
 const run=hz=>{
  const s=createState();s.mode='carousel';s.p=s.pTarget=1;
  for(let i=0;i<hz*15;i++)advanceCollection(s,1/hz);
  return s;
 };
 const s=run(30);
 for(const hz of [24,60,90,120,144])assert.ok(Math.abs(s.row-run(hz).row)<1e-9);
 const before=s.row;
 advanceCollection(s,.25,false,true);assert.equal(s.row,before);
 s.dragging=true;advanceCollection(s,.08);assert.equal(s.row,before);
 s.dragging=false;focusRow(s,4,270,0);advanceCollection(s,.08);assert.equal(s.row,before);
 updateMotion(s,270,.08,false);advanceCollection(s,.016);
 assert.ok(s.row>4&&s.row<4.002);
 transition(s,4,0,N,1000);done(s,1000);advanceCollection(s,1);
 assert.equal(s.row,4);assert.equal(s.mode,'product');
 transition(s,4,null,N,3500);done(s,3500);advanceCollection(s,.05);
 assert.ok(s.row>4);
});
test('Pitch yaw and roll reach ±10 degrees without exceeding the range or drifting at the seam',()=>{
 const max=10*Math.PI/180;
 for(let i=0;i<N;i++){
  const values=Array.from({length:720},(_,j)=>oscillation(i,j/20));
  for(const key of ['pitch','yaw','roll']){
   const v=values.map(x=>x[key]);
   assert.ok(Math.max(...v)>.999*max&&Math.min(...v)<-.999*max);
   assert.ok(v.every(t=>Math.abs(t)<=max));
   assert.ok(oscillation(i,15,0)[key]===0);
  }
  const rel=wrapRel(i-10.95,N);
  assert.ok(Math.abs(rel-wrapRel(i-10.95-N,N))<1e-8);
  const a=carouselSlot(rel,1.81,10,1,820,1,i);
  const b=carouselSlot(wrapRel(i-10.95-N,N),1.81,10,1,820,1,i);
  for(const key of ['roll','pitch','yaw','x','h'])assert.ok(Math.abs(a[key]-b[key])<1e-8);
  const screen=carouselSlot(rel,1.81,10,1,820,0,i);
  assert.equal(screen.pitch,a.pitch);assert.equal(screen.yaw,a.yaw);
  assert.ok(Math.abs(screen.roll-Math.PI/30-oscillation(i,10).roll)<1e-8);
 }
 const s=createState();advanceCollection(s,15,true);assert.equal(s.row,0);assert.equal(s.elapsed,0);
});
test('The centred workstation clears the logo, action and carousel captions',()=>{
 for(const [w,h] of [[320,568],[375,667],[390,844],[430,932],[568,320],[812,375],[768,1024],[1024,768],[1440,900],[2048,786],[3440,1440]]){
   const f=heroFrame(w,h),m=carouselMetrics(w/h,h);
   assert.ok(f.ax+f.width/2<w);
   assert.equal(f.ax,w/2);
   assert.ok(f.ay-f.height/2>=Math.min(43,h*.10));
   assert.ok(f.ay+f.height/2<=h-Math.min(55,h*.14));
   for(let j=0;j<600;j++){
     const a=carouselSlot(0,w/h,j/12,1,h,1,j%N);
     const extent=a.h*h*.5*(Math.abs(Math.cos(a.roll))+.133*Math.abs(Math.sin(a.roll)));
     const centre=h*(.5-a.y);
     assert.ok(centre-extent>=m.top-.006*h);
     assert.ok(centre+extent<=h-m.reserve+.006*h);
   }
   const d=detailFrame(w,h,0,131,0,0);
   assert.ok(d.fadeSize>=36);
   assert.ok(Math.abs(d.subject.y+d.subject.h+d.fadeBottom-h)<1e-8);
 }
});
test('Only the brand sign and the centred instrument action remain in the main row',()=>{
 const markup=file(new URL('../src/index.html',import.meta.url),'utf8');
 const row=markup.split('<section id="ui-carousel"')[1].split('</section>')[0];
 assert.equal(row.match(/<button /g).length,1);
 assert.match(row,/id="view-btn"/);
 assert.match(row,/id="inst-name"/);
 assert.doesNotMatch(row,/class="count"|id="current"|<svg|chevron|arrow/);
 assert.match(markup,/class="emblem"/);
 assert.doesNotMatch(markup,/rail-(prev|next)|id="(next|prev)-btn"/);
});
test('A single workstation and its practical light share the same camera gate',async()=>{
 const {plateFrame}=await import('../src/layout.js');
 const html=read('index.html').toString('utf8');
 assert.match(html,/<h2 class="sr">Dental workstation<\/h2>/);
 assert.match(html,/<span>Explore instruments<\/span>/);
 assert.match(html,/id="idle" hidden>\s*<i class="lamp">/);
 assert.doesNotMatch(html,/id="(precision|studies|rays|skip)"|scan-bank|>Precision<|Skip intro/i);
 const {lights,frames,rest,lampRest}=JSON.parse(file(new URL('../src/intro-frames.json',import.meta.url)));
 assert.equal(lights.length,frames.length);
 assert.equal(lights[0][2],0);assert.equal(lights.at(-1)[2],1);
 assert.ok(Math.abs(lights[0][0]-lights.at(-1)[0])>100);
 for(const [w,h] of [[320,568],[375,667],[390,844],[430,932],[768,1024],[667,375],[1024,512],[1363,936],[1920,1080],[3440,1440]]){
   const f=plateFrame(w,h);
   for(const [x,y,a] of [...lights,lampRest]){
     assert.ok(a>=0&&a<=1);
     if(a>0)assert.ok(f.left+x*f.k>0&&f.top+y*f.k>0&&f.left+x*f.k<w&&f.top+y*f.k<h);
   }
   for(const [x,y,b,d] of [...frames,rest]){
     assert.ok(f.left+(x-b/2)*f.k>=0&&f.left+(x+b/2)*f.k<=w);
     assert.ok(f.top+(y-d/2)*f.k>=0&&f.top+(y+d/2)*f.k<=h);
   }
 }
});
test('Intro words and all eleven names preserve shaping and space around the ink',async()=>{
 const {revealName}=await import('../src/ui-motion.js');
 let count=0;
 const el={textContent:'',animate(){count++}};
 for(const ins of items){
   revealName(el,ins.name);
   assert.equal(el.textContent,ins.name);
   revealName(el,ins.name,{reduced:true});
   assert.equal(el.textContent,ins.name);
 }
 assert.equal(count,items.length);
 const intro=file(new URL('../src/intro.js',import.meta.url),'utf8');
 assert.match(intro,/word.textContent=text/);
 const css=file(new URL('../src/showroom.css',import.meta.url),'utf8');
 assert.match(css,/#inst-name,#d-head span,#intro-copy \.sw\{\s*overflow:visible;[^}]*padding:\.2em \.22em/);
 assert.doesNotMatch(css,/\.sc\s*\{/);
});
test('The opening film and both stills preserve the studio behind the chair',()=>{
 const mp4=read('assets/img/opening.mp4');
 const avc=mp4.indexOf('avc1',mp4.indexOf('stsd'));
 assert.ok(avc>0);
 assert.equal(mp4.readUInt16BE(avc+28),1920);
 assert.equal(mp4.readUInt16BE(avc+30),720);
 for(const name of ['opening-cover','workstation']){
   const b=read('assets/img/'+name+'.webp');
   assert.ok(b.indexOf('ALPH')>0);
 }
});
const satinIds=['composite-scalpel','scalpel','dissecting-scalpel'];
for(const id of satinIds)test(id+' is a closed surface with finite normals, valid indices and two UV sets',()=>{
  const path='assets/models/'+id+'.glb',model=glb(path);
  const bytes=read(path),packed=bytes.subarray(28+bytes.readUInt32LE(12));
  const parts=model.bufferViews.map(v=>decodeView(v,packed));
  let start=0;
  model.bufferViews.forEach((v,i)=>{v.byteOffset=start;start+=parts[i].length});
  const bin=Buffer.concat(parts);
  assert.equal(model.meshes.length,1);assert.equal(model.meshes[0].primitives.length,1);
  const p=model.meshes[0].primitives[0];
  const mat=model.materials[p.material];
  assert.equal(mat.name,'Dental satin');
  assert.ok(mat.normalTexture&&mat.pbrMetallicRoughness.baseColorTexture);
  const pos=model.accessors[p.attributes.POSITION],normal=model.accessors[p.attributes.NORMAL];
  const idx=model.accessors[p.indices];
  assert.ok(idx.count/3>=20000);
  assert.equal(idx.componentType,5123);assert.equal(pos.componentType,5122);
  assert.equal(normal.componentType,5122);assert.ok(pos.normalized&&normal.normalized);
  for(const name of ['NORMAL','TEXCOORD_0','TEXCOORD_1']){
    assert.equal(model.accessors[p.attributes[name]].count,pos.count);
  }
  function offset(acc,i){
    const v=model.bufferViews[acc.bufferView];
    return (v.byteOffset||0)+(acc.byteOffset||0)+i*(v.byteStride||2);
  }
  function vec(acc,i){
    const j=offset(acc,i);
    return [bin.readInt16LE(j),bin.readInt16LE(j+2),bin.readInt16LE(j+4)];
  }
  const normals=Array.from({length:pos.count},(_,i)=>vec(normal,i));
  const coords=Array.from({length:pos.count},(_,i)=>vec(pos,i));
  assert.ok(normals.every(n=>Math.abs(Math.hypot(...n)-32767)<1.1));
  assert.equal(new Set(coords.map(v=>v.join(','))).size,pos.count);
  const edges=new Set();
  for(let i=0;i<idx.count;i+=3){
    const tri=[0,1,2].map(j=>bin.readUInt16LE(offset(idx,i+j)));
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3];
      assert.ok(a<pos.count&&a!==b);
      const key=a*pos.count+b;
      assert.ok(!edges.has(key));edges.add(key);
    }
    const [a,b,c]=tri.map(v=>coords[v]);
    const [x,y,z]=b.map((v,j)=>v-a[j]),[u,v,w]=c.map((n,j)=>n-a[j]);
    const cross=[y*w-z*v,z*u-x*w,x*v-y*u];
    const dot=tri.reduce((sum,k)=>sum+normals[k].reduce((s,n,j)=>s+cross[j]*n,0),0);
    assert.ok(dot>0,'nondegenerate face pointing outwards');
  }
  for(const edge of edges){
    const i=Math.floor(edge/pos.count),j=edge%pos.count;
    assert.ok(edges.has(j*pos.count+i),'no open seams');
  }
  assert.equal(pos.count-edges.size/2+idx.count/3,2);
});
test('The three new pieces share their meshes across tiers within the compact transfer budget',()=>{
 const bytes=satinIds.reduce((sum,id)=>sum+read('assets/mobile/models/'+id+'.glb').length,0);
 assert.ok(bytes<660000);
 for(const id of satinIds){
   const image=read('assets/carrellata/'+id+'.webp');
   const small=read('assets/mobile/carrellata/'+id+'.webp');
   assert.ok(image[20]&16);assert.ok(small[20]&16);
   assert.equal(image.readUIntLE(24,3)+1,840);
   assert.equal(small.readUIntLE(24,3)+1,500);
 }
});

import { inlays, dualEnd, finishes, caseFile, editionFile, gripSpan } from '../src/finishes.js';
import {kit,projection,projectPoint,lap} from '../src/precision.js';
import {advanceTray} from '../src/motion.js';
import {assembly} from '../src/precision-gl.js';
import {inserts} from '../src/inserts.js';
import { createHash } from 'node:crypto';

test('All 11 engraved meshes register the Modulo 24 artwork in both model sizes',()=>{
 for(const item of items)for(const dir of ['','mobile/']){
   const b=read('assets/'+dir+'models/'+item.id+'.glb');
   const model=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
   const materials=model.materials.filter(m=>!m.name.includes('mirror face'));
   assert.ok(materials.length);
   for(const m of materials){
     assert.equal(m.extras.identity,'Memento Dental / Modulo 24');
     const [centre,width]=m.extras.studioRegistration;
     assert.ok(Math.abs(centre)+.42*width<=1&&width>0&&width<gripSpan[item.id]);
     const map=m.pbrMetallicRoughness.baseColorTexture;
     const tex=model.textures[map.index].extensions.EXT_texture_webp.source;
     assert.match(model.images[tex].name,/Memento Dental.*Modulo 24/);
     assert.ok(model.meshes.some(mesh=>mesh.primitives.some(prim=>prim.material===model.materials.indexOf(m)
       &&prim.attributes['TEXCOORD_'+(map.texCoord||0)]!==undefined)));
   }
 }
});

test('Gold zones cover exactly half the axis, never overlapping one another',()=>{
 for(const {id} of items){
   const [tip,a,b]=inlays[id],end=dualEnd(id)?tip:0;
   assert.ok(tip>0&&a>=-1+tip&&b>a&&b<=1-end);
   assert.ok(Math.abs(tip+b-a+end-1)<1e-8,id);
 }
});

test('33 distinct cases, 99 stills, 66 row images and fitted liners follow the selected edition',()=>{
 assert.deepEqual(finishes,['silver','black','elite']);
 const cases=new Set();
 const html=read('index.html').toString('utf8');
 assert.deepEqual([...html.matchAll(/data-finish="(\w+)"/g)].map(m=>m[1]),finishes);
 assert.match(html,/id="presentation-case"/);
 for(const item of items)for(let i=0;i<3;i++){
   const path=caseFile(item,i);
   assert.equal(path,'assets/precision/'+item.id+'-'+finishes[i]+'.webp');
   isWebp(path);const image=read(path);
   cases.add(createHash('sha256').update(image).digest('hex'));
   const p=kit(item.id), pos=image.indexOf(Buffer.from([0x9d,1,42]));
   assert.ok(pos>=0);
   assert.equal(image.readUInt16LE(pos+3)&16383,1800);
   assert.equal(image.readUInt16LE(pos+5)&16383,Math.round(1800*p.b/p.L));
   for(const file of [item.carouselStill,item.carouselStill.replace('assets/','assets/mobile/'),...item.sections.map(s=>s.still)]){
     isWebp(editionFile(file,i));
     if(i!==0)assert.notDeepEqual(read(editionFile(file,i)),read(file));
   }
   isWebp(p.linen);isWebp(p.lining);assert.ok(inserts[item.id].length>8);
 }
 assert.equal(cases.size,33);
});
test('Every tool has its own moulded well and a valid indexed assembly',()=>{
 const shapes=new Set();
 for(const {id} of items){
   const p=kit(id),path=inserts[id],mesh=assembly(p);
   shapes.add(JSON.stringify(path));
   for(const [x,y] of path){
     assert.ok(Math.abs(x)/10000<p.L/2-.021 && Math.abs(y)/10000<p.b/2-.021,id);
   }
   for(const attr of Object.values(mesh.attributes)){
     assert.ok(attr.array.every(Number.isFinite));
     assert.equal(attr.count,mesh.attributes.position.count);
   }
   assert.ok(mesh.index.array.every(v=>v>=0&&v<mesh.attributes.position.count));
   assert.ok(mesh.index.count>9000&&mesh.index.count%3===0);
   mesh.dispose();
 }
 assert.equal(shapes.size,items.length);
});
test('Both rendering paths leave text and controls clear through each full revolution',()=>{
 const sizes=[[320,568,182,12],[390,715,177,20],[430,932,204,34],[568,320,94,0],
   [844,390,110,21],[768,1024,215,20],[910,710,193,0],[1280,640,164,0],
   [1363,936,185,0],[2048,784,160,0],[2560,1080,220,0]];
 for(const {id} of items){
   const p=kit(id),mesh=assembly(p),v=mesh.attributes.position;
   for(const [w,h,t,safe] of sizes){
     const f=detailFrame(w,h,0,t,safe,2),r=f.subject;
     assert.ok(r.y>f.text.y+f.text.h && r.y+r.h<f.turnY && f.turnY<f.tabY);
     for(const flat of [false,true])for(let a=0;a<360;a+=4){
       const pose=projection(f,p,Math.PI*a/180,flat);
       assert.ok(pose.unit>0);
       for(let j=0;j<v.count;j+=41){
         const [x,y]=projectPoint(f,pose,v.getX(j),v.getY(j),v.getZ(j));
         if(!(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)){
           assert.fail(JSON.stringify({id,w,h,flat,a,x,y,r}));
         }
       }
     }
   }
   mesh.dispose();
 }
});

test('Studio includes fine deterministic variations in the dark falloff, with no animated noise',async()=>{
 const {paintStudio}=await import('../src/studio.js');
 const w=540,h=320;
 const old=globalThis.devicePixelRatio;
 globalThis.devicePixelRatio=1;
 try{
   function render(){
     let pixels;
     const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>pixels=im.data};
     const style={setProperty(){}};
     const scene={style,parentElement:{style}};
     paintStudio({dataset:{},getContext:()=>ctx,parentElement:scene},w,h);
     return pixels;
   }
   const a=render();assert.deepEqual(a,render());
   const samples=new Set();
   for(let y=8;y<32;y++)for(let x=w-25;x<w-1;x++){
     const off=4*(y*w+x);samples.add(a[off]);assert.equal(a[off+3],255);
   }
   assert.ok(samples.size>=4);
 }finally{
   if(old===undefined)delete globalThis.devicePixelRatio;
   else globalThis.devicePixelRatio=old;
 }
});

import {createPointer} from '../src/ui-motion.js';
test('Taglio 04 uses the original cut and tip coordinates for both pointer sizes',()=>{
  const html=read('index.html').toString(),styles=read('showroom.css').toString();
  const marker=html.slice(html.indexOf('<div id="cursor"'),html.indexOf('<script type="module"'));
  for(const [key,asset,px,tip] of [
    ['point','puntatore',34,[6.90625,5.3125]],['view','apri',43,[8.734375,6.71875]],
    ['drag','trascina',59,[29.5,29.5]],['rotate','ruota',55,[27.5,27.5]]
  ]){
    const src='assets/brand/taglio/'+asset+'.svg';
    assert.ok(marker.includes('class="'+key+'" src="'+src+'" width="'+px+'" height="'+px+'" alt=""'));
    const art=read(src).toString();
    assert.match(art,/viewBox="0 0 64 64"/);
    assert.ok(art.includes('Taglio · '+asset));
    const angled=key==='point'||key==='view';
    const offset=angled?['20.3125%','15.625%']:['50%','50%'];
    assert.ok(styles.includes('translate:-'+offset[0]+' -'+offset[1]));
    assert.ok(styles.includes('transform-origin:'+offset.join(' ')));
    assert.deepEqual(offset.map(n=>parseFloat(n)*px/100),tip);
  }
  assert.doesNotMatch(marker,/<span|View|Scroll|Drag|Rotate/);
});

test('One downward Taglio chevron replaces the pill and the carousel has no lateral arrows',()=>{
  const html=read('index.html').toString();
  for(const [id,icon] of Object.entries({'enter-btn':'giu','back-btn':'sinistra','finish-btn':'destra','turn-btn':'ruota'})){
    const pos=html.indexOf('id="'+id+'"');
    assert.ok(pos>0);
    const src='assets/brand/taglio/'+icon+'.svg';
    assert.ok(html.slice(pos,html.indexOf('</button>',pos)).includes('src="'+src+'"'));
    assert.ok(read(src).toString().includes('Taglio · '+icon));
  }
  const row=html.slice(html.indexOf('id="ui-carousel"'),html.indexOf('id="ui-product"'));
  assert.equal(row.match(/<img /g)?.length,1);
  assert.match(row,/id="view-btn"[^>]+aria-label="Open instrument"><img src="assets\/brand\/taglio\/giu.svg"/);
  assert.doesNotMatch(row,/View instrument|destra.svg|sinistra.svg/);
  const css=file(new URL('../src/showroom.css',import.meta.url),'utf8');
  assert.match(css,/#view-btn img,[^{]+\{\s*animation:descend [^}]+infinite/);
});

test('The desktop pointer tracks a moving subject at rest, and yields to touch, pen, keyboard and accessibility preferences',async t=>{
  const win=new EventTarget(),doc=new EventTarget(),pref=new EventTarget();
  const classes=new Set();
  doc.body={classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}};
  let prefQuery='';
  Object.assign(globalThis,{window:win,document:doc,matchMedia:q=>{prefQuery=q;return pref;}});
  t.after(()=>{for(const key of ['window','document','matchMedia'])delete globalThis[key];});
  const el={style:{},dataset:{state:'off'},querySelectorAll:()=>[{decode:()=>Promise.resolve()}]};
  let state='point',zone='#stage';
  const cursor=createPointer(el,(z,x,y)=>z==='control'?z:state);
  const move=(kind='mouse')=>{
    const e=new Event('pointermove');
    Object.assign(e,{pointerType:kind,clientX:560.5,clientY:421});
    win.closest=q=>q===zone;
    win.dispatchEvent(e);
  };
  move();assert.equal(classes.size,0);
  await new Promise(resolve=>setImmediate(resolve));
  move();assert.ok(classes.has('custom'));
  assert.equal(el.dataset.state,'point');
  const fixed=el.style.transform;
  assert.equal(fixed,'translate3d(560.5px,421px,0)');
  let now=performance.now();
  for(state of ['view','drag','rotate']){
    cursor.refresh(now+=60);
    assert.equal(el.dataset.state,state);assert.equal(el.style.transform,fixed);
  }
  zone='button';move();assert.equal(el.dataset.state,'control');
  assert.equal(el.style.transform,fixed);
  for(const kind of ['touch','pen']){
    move();move(kind);assert.equal(el.dataset.state,'off');assert.equal(classes.size,0);
  }
  for(const event of ['keydown','blur','pointercancel','pointerout']){
    move();win.dispatchEvent(new Event(event));assert.equal(classes.size,0);
  }
  assert.match(prefQuery,/prefers-reduced-motion: reduce/);
  assert.match(prefQuery,/forced-colors: active/);
  move();pref.matches=true;pref.dispatchEvent(new Event('change'));
  move();assert.equal(el.dataset.state,'off');assert.equal(classes.size,0);
});

test('Two emblem halves and thirteen original glyphs draw in order',async()=>{
 const {letterPhase,introTiming}=await import('../src/intro.js');
 const html=read('index.html').toString('utf8').split('id="signature"')[1].split('</svg>')[0];
 assert.equal(html.match(/pathLength="1"/g)?.length,15);
 const onset=Array(15).fill(Infinity);
 for(let t=introTiming.start-.05;t<introTiming.hold;t+=.005)for(let i=0;i<15;i++){
   const {solid,trace}=letterPhase(i,t);
   if(trace>0)onset[i]=Math.min(onset[i],t);
   assert.ok(trace>=solid&&solid>=letterPhase(i,t-.005).solid);
 }
 assert.ok(onset.every((t,i)=>isFinite(t)&&(!i||t-onset[i-1]>.039)));
 for(let i=0;i<15;i++)assert.equal(letterPhase(i,introTiming.hold).solid,1);
});
test('The opening preserves the signature and keeps moving even on slow devices',async()=>{
 const {introTiming,advanceOpening}=await import('../src/intro.js');
 for(const fps of [24,30,60,120])for(const at of [0,3.8,Infinity]){
   const clock={lead:0,shot:0};
   let seconds=0,lastShot=0,sawLights=false,shot;
   do {
     seconds+=1/fps;
     shot=advanceOpening(clock,1/fps,seconds>=at);
     if(seconds<introTiming.hold)assert.ok(!shot.visible&&!shot.done&&shot.signature===1&&shot.cover===1);
     if(shot.visible)assert.equal(clock.lead,introTiming.hold);
     if(shot.room>0&&shot.room<1&&shot.cover===0)sawLights=true;
     assert.ok(shot.time>=lastShot);
     lastShot=shot.time;
   }while(!shot.done&&seconds<8);
   assert.ok(shot.done&&sawLights&&shot.room===1&&shot.signature===0);
   assert.ok(seconds>=5.95&&seconds<(at===0?6.07:6.7));
 }
});
test('Only visible and upcoming views are predicted and the 3D path only needs the case surfaces',()=>{
 for(const item of items)for(let e=0;e<3;e++){
   const [tip,grip,profile]=item.sections.map(s=>editionFile(s.still,e)),box=caseFile(item,e);
   const extra=[box,kit(item.id).linen,kit(item.id).lining];
   const sets=[[tip],[tip,grip],[grip,profile,...extra],[profile,...extra]];
   for(let k=-1;k<=2;k++){
     assert.deepEqual(artworkFor(item,e,k,false),k>=1?extra:[]);
     const paths=artworkFor(item,e,k,true);
     assert.deepEqual(paths,sets[k+1]);
     for(const url of paths){isWebp(url);assert.ok(!url.includes('/orbit/'));}
   }
 }
});
test('Predictive loads stay bounded, respect data saver and recover after errors',async()=>{
 const flush=()=>new Promise(r=>setImmediate(r));
 for(const compact of [false,true]){
   const calls=[],gate=[];
   const loader=p=>new Promise((yes,no)=>{calls.push(p);gate.push({yes,no});});
   const pre=createPreloader(items,compact,false,loader);
   const saver=createPreloader(items,compact,true,loader);
   saver.anticipate(0,0,1,true);
   assert.equal(calls.length,0);
   pre.anticipate(0,0,1,true);
   assert.equal(gate.length,compact?1:2);
   pre.anticipate(3,0,-1,true);
   pre.anticipate(4,2,-1,true);
   assert.equal(gate.length,compact?1:2);
   for(const g of gate.splice(0))g.no(Error('offline'));
   await flush();
   assert.equal(gate.length,1);
   assert.equal(calls.at(-1),editionFile(items[4].sections[0].still,2));
   gate.pop().yes('decoded');await flush();
   pre.anticipate(4,2,-1,true);assert.equal(gate.length,0);
   pre.anticipate(0,0,1,true);assert.equal(calls.at(-1),compact?calls[0]:calls[1]);
   for(const g of gate.splice(0))g.yes('ok');
   await flush();
 }
});
test('Models load once and in focus order with limited parallel downloads',async()=>{
 for(const compact of [false,true]){
   const calls=[];
   let live=0,peak=0;
   const pack=prepareModels({instruments:items},compact,1,async(url,init)=>{
     assert.equal(init.signal.aborted,false);
     calls.push(url);peak=Math.max(peak,++live);
     await new Promise(r=>setImmediate(r));
     live--;return new Response(raw(url));
   });
   assert.deepEqual(pack.order,[1,2,0,3,10,4,9,5,8,6,7]);
   assert.equal(new Set(modelOrder(N,10)).size,N);
   for(const p of [studio,chair,...pack.order.map(i=>items[i].model)]){
     const result=Buffer.from(await pack.take(p));
     assert.equal(Buffer.compare(result,read(variant(p,compact))),0,p);
   }
   assert.deepEqual(calls,[studio,chair,...pack.order.map(i=>items[i].model)].map(p=>variant(p,compact)+'.bin'));
   assert.ok(peak<=(compact?4:5));assert.equal(live,0);
   pack.cancel();await assert.rejects(pack.take(chair),/closed/);
 }
});
test('Native and JavaScript gzip produce identical results and reject missing data',async()=>{
 const saved=globalThis.DecompressionStream;
 try{
   globalThis.DecompressionStream=undefined;
   assert.equal(Buffer.compare(Buffer.from(await expand(new Response(raw(studio+'.bin')))),read(studio)),0);
   await assert.rejects(expand(new Response('',{status:404})),/404/);
 }finally{globalThis.DecompressionStream=saved;}
});
test('The desktop and small opening use the same timeline and a bounded transfer size',()=>{
 const {frames}=JSON.parse(file(new URL('../src/intro-frames.json',import.meta.url)));
 for(const [name,w,h,max] of [['opening',1920,720,860000],['opening-small',1344,504,420000]]){
   const b=raw('assets/img/'+name+'.mp4');
   const avc=b.indexOf('avc1',b.indexOf('stsd')),table=b.indexOf('stsz');
   assert.ok(avc>0&&table>0&&b.length<max);
   assert.equal(b.readUInt16BE(avc+28),w);assert.equal(b.readUInt16BE(avc+30),h);
   assert.equal(b.readUInt32BE(table+12),frames.length);
   assert.ok(b.indexOf('moov')<b.indexOf('mdat'));
 }
});
test('Vercel points to the built folder and the startup bundle stays independent of WebGL',()=>{
 const cfg=JSON.parse(file(new URL('../vercel.json',import.meta.url)));
 assert.equal(cfg.outputDirectory,'site');assert.equal(cfg.buildCommand,'npm run build');
 const html=read('index.html').toString('utf8');
 const mods=Array.from(html.matchAll(/rel="modulepreload" href="([^"]+)"/g),v=>v[1]);
 assert.ok(mods.includes(html.match(/<script type="module" src="([^"]+)"/)[1]));
 assert.ok(mods.every(m=>/^js\/(?:main|chunk)-\w+\.js$/.test(m)));
 assert.ok(mods.reduce((sum,m)=>sum+raw(m).length,0)<85000);
 const worker=html.match(/data-worker="([^"]+)"/)[1];
 assert.ok(raw(worker).length>0&&!mods.includes(worker));
 assert.match(html,/showroom\.css\?v=[0-9a-f]{12}/);
});
test('The machined arms use smooth geometry and an independent engraving UV set',()=>{
 for(const prefix of ['assets/models/','assets/mobile/models/']){
   const b=read(prefix+'dental-tweezers.glb');
   const g=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
   if(prefix.includes('/mobile/'))assert.ok(g.buffers[1].extensions.EXT_meshopt_compression.fallback);
   const p=g.meshes[0].primitives[0];
   assert.ok(g.accessors[p.indices].count/3>=65000);
   const count=g.accessors[p.attributes.POSITION].count;
   for(const key of ['NORMAL','TEXCOORD_1','TEXCOORD_2'])assert.equal(g.accessors[p.attributes[key]].count,count);
 }
});

test('All eleven short names are unique and links stay stable',()=>{
 assert.deepEqual(items.map(i=>i.id),['coricama','mouth-mirror','metz-scissors','sickle-probe','dental-tweezers','angled-probe','curved-probe','scaler-13-14','composite-scalpel','scalpel','dissecting-scalpel']);
 assert.equal(new Set(items.map(i=>i.name.toLowerCase())).size,11);
 for(const {name} of items)assert.match(name,/^[A-Z][a-z]+$/);
});

test('Every tool in each model tier carries the same complete, proportionally registered mark',()=>{
 for(const dir of ['','mobile/']){
   const stamps=new Set();
   for(const item of items){
     const b=read('assets/'+dir+'models/'+item.id+'.glb'),len=b.readUInt32LE(12);
     const model=JSON.parse(b.toString('utf8',20,20+len));
     for(const m of model.materials.filter(m=>!m.name.includes('mirror face'))){
       assert.deepEqual(m.extras.markAspect,[1340,192]);
       assert.equal(m.extras.markField,4);
       const map=m.pbrMetallicRoughness.baseColorTexture;
       const tex=model.textures[map.index].extensions.EXT_texture_webp.source;
       const v=model.bufferViews[model.images[tex].bufferView],start=28+len+(v.byteOffset||0);
       const stamp=b.subarray(start,start+v.byteLength);
       assert.equal(stamp.toString('ascii',8,12),'WEBP');
       stamps.add(createHash('sha256').update(stamp).digest('hex'));
     }
   }
   assert.equal(stamps.size,1);
 }
});

test('Focus enlarges a passing tool continuously within the available vertical room',()=>{
 for(const [w,h] of [[320,568],[390,844],[667,375],[1363,936],[1920,1080],[3440,1440]]){
   const m=carouselMetrics(w/h,h);
   for(const d of [0,.28,.7,.82,.95,1]){
     const slot=carouselSlot(d,w/h,0,0,h),projected=Math.abs(Math.cos(slot.roll))+.133*Math.abs(Math.sin(slot.roll));
     const gain=slot.h/slot.s/Math.min(m.idleRoom/projected,m.idleMax);
     assert.ok(gain>=.99999&&gain<=1.065001);
     if(!d)assert.ok(gain>1.015);
     if(d>=.82)assert.ok(Math.abs(gain-1)<.00001);
     assert.ok(projected*slot.h<=m.room+.0001);
   }
 }
});

test('Only text signals active editions and chapters, with the same icon throughout the collection',()=>{
 const css=file(new URL('../src/showroom.css',import.meta.url),'utf8');
 for(const selector of ['#chapters button[aria-current=step]','#finishes button[aria-pressed=true]']){
    const rule=css.split(selector+'{')[1].split('}')[0];
    assert.match(rule,/color:var\(--blue\)/);
    assert.doesNotMatch(rule,/border|outline|decoration|shadow|background/);
 }
 assert.doesNotMatch(css,/\.beam|#tracks::?after/);
 assert.ok(css.includes('body:not([data-mode=hero]) #logo .emblem{display:block}'));
 assert.ok(css.includes('body:not([data-mode=hero]) #logo .lockup{display:none}'));
 const js=file(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(js,/gesture.hit=slotHit\(e.clientX,e.clientY\)/);
 assert.match(js,/if\(g.hit\)open\(g.hit.i\)/);
 assert.match(js,/if\(selected\(\)!==i\)switchItem\(i\)/);
 assert.match(js,/removeAttribute\('aria-current'\)/);
});

test('Long visible frames count toward the opening, including its bounded wait',async()=>{
 const {advanceOpening}=await import('../src/intro.js');
 for(const loaded of [true,false]){
   const clock={lead:0,shot:0};
   let seconds=0,shot;
   do {
     seconds+=.4;shot=advanceOpening(clock,.4,loaded);
   }while(!shot.done&&seconds<10);
   assert.ok(shot.done&&seconds>=5.96&&seconds<=(loaded?6.41:6.81));
 }
});
test('Backdrop jobs keep the most recent screen size and transfer the same pixels as the local path',async()=>{
 const {paintStudio}=await import('../src/studio.js');
 const {devicePixelRatio,Worker}=globalThis;
 let worker;
 globalThis.Worker=class{
   constructor(){worker=this;}
   postMessage(job){this.job=job;}
   terminate(){this.stopped=true;}
 };
 globalThis.devicePixelRatio=1;
 try{
   const style={setProperty(){}}, scene={style,parentElement:{style}};
   const make=url=>{const el={parentElement:scene,dataset:{worker:url}};
     el.getContext=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData:im=>el.pixels=im.data});
     return el;
   };
   const main=make(),bg=make('studio-worker.js');
   paintStudio(main,390,844);
   paintStudio(bg,600,800);const first=worker;
   paintStudio(bg,480,800);paintStudio(bg,390,844);
   assert.equal(worker,first);assert.equal(bg.pixels,undefined);
   const {studioPixels}=await import('../src/studio.js');
   worker.onmessage({data:studioPixels(worker.job)});
   assert.equal(bg.pixels,undefined);assert.equal(worker.job.w,390);
   worker.onmessage({data:studioPixels(worker.job)});
   assert.equal(worker.stopped,true);assert.deepEqual(bg.pixels,main.pixels);
   const blocked=make('blocked.js');
   paintStudio(blocked,390,844);worker.onerror({preventDefault(){}});
   assert.deepEqual(blocked.pixels,main.pixels);
 }finally{
   globalThis.Worker=Worker;globalThis.devicePixelRatio=devicePixelRatio;
 }
});
