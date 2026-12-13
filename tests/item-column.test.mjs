import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {detailFrame,productWidth,contentWidth} from '../src/layout.js';
import {opticalName} from '../src/item-name.js';

const formats=[[320,568],[375,667],[390,844],[430,932],[568,320],[667,375],[844,390],[932,430],[768,1024],[1080,768],[1363,936],[1920,1080],[2048,788],[2560,1440],[3440,1440]];
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);

test('Title ink reaches both guides including side bearings and negative tracking',()=>{
  // Wide, narrow, overhanging and descending glyphs at a reference em of 512.
  for(const [left,right,asc,desc,n] of [[-25,1712,377,104,7],[-34,1364,383,6,6],[4,2221,383,6,9],[-8,1550,372,5,5]]){
    const sample={actualBoundingBoxLeft:left,actualBoundingBoxRight:right,
      actualBoundingBoxAscent:asc,actualBoundingBoxDescent:desc,
      fontBoundingBoxAscent:496,fontBoundingBoxDescent:123.5};
    for(const [w,h] of formats){
      const width=productWidth(w,h),fit=opticalName(sample,n,width),k=fit.size/512;
      near(fit.x-left*k,0);
      near(fit.x+right*k-(n-1)*.052*fit.size,width);
      const baseline=fit.y+(512+496-123.5)*.5*k;
      const top=baseline-asc*k,bottom=baseline+desc*k;
      assert.ok(top>=-.001 && bottom<=fit.height+.001);near(top+bottom,fit.height);
    }
  }
});

test('All three chapters keep the same centred product column and clear the controls',()=>{
  for(const [w,h] of formats){
    const width=productWidth(w,h),mini=w>h&&h<=455;
    const reserve=Math.ceil(.327*width)+(mini?75: h>1000?152:129);
    for(const k of [0,1,2]){
      const f=detailFrame(w,h,0,reserve,0,k);
      assert.ok(width<=contentWidth(w,h)&&width>=204);
      near(f.text.x+f.text.w*.5,w*.5);near(f.text.w,width);
      assert.ok(f.subject.y>f.text.y+f.text.h);
      assert.ok(f.subject.h>(mini?49:95));
      if(k===2){
        assert.ok(f.turnY>f.subject.y+f.subject.h);
        assert.ok(f.turnY<f.tabY);
      }
    }
  }
});

test('Name, copy, finishes and views share a single width, logo and rotate use one axis',()=>{
  const css=file('src/showroom.css','utf8');
  assert.match(css,/#text,#chapters\{[^}]*left:var\(--axis\)[^}]*width:var\(--copy-w\)/);
  assert.match(css,/#finishes,#chapters\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
  for(const selector of ['header','.turn'])assert.ok(css.split(selector+'{')[1].split('}')[0].includes('left:var(--axis)'));
  for(const selector of ['#d-head','#d-copy','#finishes'])assert.ok(css.split(selector+'{')[1].split('}')[0].includes('width:100%'));
  assert.doesNotMatch(css,/--choice-w|--turn-x/);
  assert.match(file('src/index.html','utf8'),/<h2 id="d-head"><span><\/span><\/h2>/);
});
