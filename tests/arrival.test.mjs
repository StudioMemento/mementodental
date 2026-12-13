import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {arrival,endTime,frameScale,projectFrame} from '../src/arrival.js';
import {plateFrame} from '../src/layout.js';
import {introTiming} from '../src/intro.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const reel=JSON.parse(read('src/intro-frames.json'));
const sizes=[[320,568],[375,667],[390,844],[844,390],[768,1024],[1024,768],
             [1363,936],[1920,1080],[2048,791],[3440,1440]];

test('The orbit pulls back, reaches rest before the handoff and keeps the intro duration',()=>{
  let last=arrival(0);
  assert.ok(last.yaw*180/Math.PI>64&&last.yaw*180/Math.PI<65);
  assert.ok(last.distance<3.6);
  assert.ok(frameScale(0,390/844)<frameScale(0,2048/791));
  for(let i=1;i<=360;i++){
    const pose=arrival((i/360)*endTime);
    assert.ok(pose.yaw<=last.yaw && pose.zoom<=last.zoom && pose.distance>=last.distance);
    last=pose;
  }
  assert.ok(last.distance>18);
  assert.equal(last.zoom,1);
  for(const name of ['yaw','pitch','offsetX','offsetY','offsetZ'])assert.equal(Math.abs(last[name]),0);
  const {duration,rate,roll,hold}=introTiming;
  assert.ok(endTime<=duration);
  assert.ok(duration/rate>2.25&&duration/rate<2.4);
  assert.ok(hold+roll+duration/rate<=6);
  assert.deepEqual(arrival(duration),arrival(endTime));
});

test('The screen crosses the seat and meets the original workstation and lamp',()=>{
  const {w,frames,quad,rest,lights,lampRest}=reel;
  assert.equal(quad.length,frames.length);
  assert.equal(lights.length,frames.length);
  assert.ok(frames[0][0]<w/2&&rest[0]>w/2);
  assert.ok(frames[0][2]*3<rest[2]);
  assert.deepEqual(frames.at(-1),rest);
  assert.deepEqual(lights.at(-1),lampRest);
  const digest=createHash('sha256').update(read('site/assets/img/workstation.webp')).digest('hex');
  assert.equal(digest,'7c958da539dbb645cb255842604ec8470ba358bb1458f398163d7847924c3952');
});

test('Every film frame maps the live display to all four corners at every aspect ratio',()=>{
  for(const [w,h] of sizes){
    const c=plateFrame(w,h);
    for(const [i,raw] of reel.quad.entries()){
      const p=projectFrame(c,reel,i,w/h),m=p.matrix;
      const label=w+'x'+h+' frame '+i;
      assert.ok(m&&m.every(Number.isFinite),label);
      const inside=(x,y)=>x>=0&&x<=w&&y>=0&&y<=h;
      assert.ok(inside(p.gx,p.gy),label+' centre');
      if(p.bulb[2]>.01)assert.ok(inside(...p.bulb),label+' lamp');
      for(const [j,[x,y]] of [[0,0],[p.gw,0],[p.gw,p.gh],[0,p.gh]].entries()){
        const d=m[3]*x+m[7]*y+1;
        const X=p.gx+(m[0]*x+m[4]*y+m[12])/d,Y=p.gy+(m[1]*x+m[5]*y+m[13])/d;
        const ex=c.left+(reel.w/2+(raw[2*j]-reel.w/2)*p.z)*c.k;
        const ey=c.top+(reel.h/2+(raw[2*j+1]-reel.h/2)*p.z)*c.k;
        assert.ok(Math.hypot(X-ex,Y-ey)<1e-5,label+' corner '+j);
        if(i/reel.fps>=1.42)assert.ok(inside(X,Y),label+' lit corner '+j);
      }
    }
    assert.equal(frameScale(endTime,w/h),1);
  }
});

test('Fast-start motion and cover stay below the previous transfer sizes',()=>{
  for(const [asset,limit] of [['opening-small.mp4',409094],['opening.mp4',849688],['opening-cover.webp',93338]]){
    assert.ok(read('site/assets/img/'+asset).length<=limit,asset);
  }
});
