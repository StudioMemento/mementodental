import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {railPose,detailFrame} from '../src/layout.js';
import {createState,axialRoll,productPhase,transition,updateMotion,focusRow,advanceTray} from '../src/motion.js';
import {kit,projection} from '../src/precision.js';
import {makeRelief} from '../src/relief.js';

const catalog=JSON.parse(file('site/assets/catalogo.json')).instruments;
const n=catalog.length;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8, x+' differs from '+y);
function ready(index,k=0){
  const S=createState();
  S.row=index;
  transition(S,index,k,n,0,true);
  updateMotion(S,1000,1,true);
  return S;
}

test('All visible thumbnail centres stay one slot apart through every seam',()=>{
  for(const width of [250,320,398,556,684,1100]){
    const slot=Math.max(44,width/(width<270?4.84:width<560?5.18:7.18));
    let before=[];
    for(let i=-650;i<=650;i++){
      const poses=catalog.map((_,j)=>railPose(j,i/36,n,slot,width));
      poses.forEach(({x,alpha,scale},j)=>{
        if(before[j]&&Math.abs(before[j].x-x)>slot){
          assert.equal(before[j].alpha,0);assert.equal(alpha,0);
        }
        assert.ok(scale>0&&scale<=1&&alpha>=0&&alpha<=1);
      });
      const row=poses.filter(p=>p.alpha>0).sort((a,b)=>a.x-b.x);
      for(let j=1;j<row.length;j++)near(row[j].x-row[j-1].x,slot);
      before=poses;
    }
  }
});

test('Both fast and reversed releases settle once without overshooting',()=>{
  for(const v of [-.19,-.002,0,.001,.012,.16])for(const direction of [-1,1]){
    const S=ready(3);
    S.row=3+.37*direction;
    const dest=3+direction*3;
    focusRow(S,dest,480,1000,v);
    for(let t=0;t<=485;t+=5){
      const last=S.row;
      updateMotion(S,1000+t,.005,false);
      assert.ok(direction*(S.row-last)>=-1e-9);
      assert.ok(direction*(dest-S.row)>=-1e-9);
    }
    assert.equal(S.row,dest);assert.equal(S.glide,null);
  }
});

test('A replacement only changes model at zero coverage, even on a second swipe',()=>{
  for(const k of [0,1,2])for(const when of [1,122,234,235,236,346,502,619]){
    const S=ready(10,k);
    transition(S,0,k,n,1100);
    const cut=productPhase({...S.tr,t:S.tr.cut});
    assert.equal(cut.alpha,0);assert.equal(cut.index,0);
    updateMotion(S,1100+when,.016,false);
    const visible=productPhase(S.tr);
    transition(S,9,k,n,1100+when);
    const next=productPhase(S.tr);
    near(visible.alpha,next.alpha);
    if(visible.alpha>0){
      assert.equal(visible.index,next.index);near(visible.offset,next.offset);
    }
    let prev=next;
    for(let time=0;time<=700;time+=3){
      updateMotion(S,1100+when+time,.003,false);
      const sample=productPhase(S.tr);
      if(sample.index!==prev.index)assert.ok(Math.max(prev.alpha,sample.alpha)<.001);
      assert.ok(Math.abs(sample.alpha-prev.alpha)<.027);
      prev=sample;
    }
    assert.equal(prev.index,9);near(prev.alpha,1);near(prev.offset,0);
  }
});

test('Profile lens and centre stay fixed for a complete revolution in both renderers',()=>{
  for(const [w,h,th] of [[320,568,128],[390,844,141],[844,390,82],[1440,820,122],[2048,788,119]]){
    const f=detailFrame(w,h,0,th,0,2);
    for(const {id} of catalog)for(const flat of [true,false]){
      const tray=kit(id),p=projection(f,tray,0,flat);
      for(let deg=0;deg<=360;deg+=3){
        const q=projection(f,tray,deg*Math.PI/180,flat);
        for(const key of ['tilt','x','y','unit','focal'])assert.equal(p[key],q[key]);
      }
    }
  }
  const S=ready(2,2);
  advanceTray(S,2000,.04,false);
  const old=S.spin;assert.ok(old>0);
  advanceTray(S,2100,.04,false,true);
  near(S.spin,old);
  advanceTray(S,2200,.04,false);
  assert.ok(S.spin>old);
});

test('Axial motion starts at rest, reverses gently and respects reduced motion',()=>{
  for(const {id} of catalog)for(const k of [0,1]){
    let low=0,high=0,last=0;
    for(let frame=0;frame<24*60;frame++){
      const t=frame/60,roll=axialRoll(id,k,t);
      assert.equal(axialRoll(id,k,t,true),0);assert.equal(axialRoll(id,2,t),0);
      assert.ok(Math.abs(roll-last)<.004);
      last=roll;low=Math.min(low,roll);high=Math.max(high,roll);
    }
    assert.ok(high>.28&&low<-.28);
    assert.ok(Math.max(high,-low)<=Math.PI*(k===0?36:24)/180+1e-8);
  }
  const S=ready(0);
  updateMotion(S,1100,.05,false);near(S.tr.idle,.05);
  updateMotion(S,1150,.05,true);near(S.tr.idle,.05);
});

test('All 22 reliefs decode to a moving surface, including slim tips',()=>{
  for(const {id} of catalog)for(const k of [0,1]){
    const data=gunzipSync(file('site/assets/relief/'+id+'-'+k+'.bin'));
    const bytes=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
    const paint=makeRelief(bytes,{width:240,height:150,data:new Uint8ClampedArray(240*150*4).fill(191)});
    const start=paint(0).slice();
    assert.ok(start.some(x=>x>0),id);
    assert.ok(paint(.12).some((x,i)=>x!==start[i]),id);
    assert.deepEqual(paint(0),start);
  }
});

test('Two lines of information, neutral blur, instant wrapping and optional software worker',()=>{
  const html=file('site/index.html','utf8'),css=file('src/showroom.css','utf8');
  assert.match(html,/id="d-head"/);assert.match(html,/id="d-copy"/);
  assert.doesNotMatch(html,/d-name/);assert.doesNotMatch(file('src/main.js','utf8'),/sec\.heading/);
  assert.match(css,/\.tiny\{[^}]*transition:none/);
  assert.doesNotMatch(css,/\.fb-plate[^\{]*\{[^}]*mask-image/);
  assert.doesNotMatch(file('src/post.js','utf8'),/vec3\(16\.\s*\/\s*255\.\)/);
  assert.match(html,/data-relief=/);
  assert.doesNotMatch(html,/<link[^>]*rel="[^"]*preload"[^>]*relief/);
});
