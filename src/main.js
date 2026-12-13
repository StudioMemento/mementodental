import {editionFile,finishes} from './finishes.js';
import {createIntro} from './intro.js';
import {createPreloader} from './preload.js';
import {prepareModels} from './pack.js';
import {paintStudio} from './studio.js';
import {revealName,createPointer} from './ui-motion.js';
import {fitName} from './item-name.js';
import {railPose,wrap,wrapRel,clamp,nearestSlot,carouselMetrics,detailFrame,contentWidth} from './layout.js';
import {productPhase,advanceTray,advanceCollection,createState,travel,focusRow,transition,advanceDetail,updateMotion,indexOfRow,fling,nearest} from './motion.js';
import {createDOMView} from './dom.js';
import data from '../site/assets/catalogo.json';

const $=s=>document.querySelector(s);
const studio=$('#studio'),backdrop=$('#backdrop');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const smallInput=matchMedia('(pointer:coarse)').matches;
const query=new URLSearchParams(location.search);
const compact=smallInput||innerWidth<740||navigator.deviceMemory<=4||navigator.connection?.saveData===true;
const catalog=compact?{...data,instruments:data.instruments.map(ins=>({...ins,
  carouselStill:ins.carouselStill.replace('assets/','assets/mobile/')}))}:data;
const list=catalog.instruments,N=list.length;
const stage=$('#stage'),canvas=$('#gl'),hero=$('#ui-hero'),car=$('#ui-carousel'),product=$('#ui-product');
const logo=$('#logo'),enter=$('#enter-btn'),nameEl=$('#inst-name'),viewButton=$('#view-btn'),back=$('#back-btn');
const tracks=$('#tracks'),rail=$('#rail'),live=$('#live'),textBox=$('#text'),chapters=$('#chapters');
const btns=[...chapters.querySelectorAll('button')];
const clock=()=>performance.now(),S=createState();
const cases=$('#presentation-case'),swatches=$('#finishes'),coatings=[...swatches.querySelectorAll('button')];
const selectedFinishes=Array(N).fill(0);
const names=['Silver','Black','Elite'];
S.finishes=selectedFinishes;
const first=Math.max(0,list.findIndex(x=>x.id==='mouth-mirror'));
S.row=S.rowTarget=first;
const center=()=>indexOfRow(S,N);
const selected=()=>S.mode==='product'?S.tr.i:center();
const rowSlot=()=>carouselMetrics(innerWidth/innerHeight,innerHeight).spacing*innerHeight;
const fallback=createDOMView({root:stage,catalog,reduced,compact});
$('#poster').remove();
const saveData=!!navigator.connection?.saveData;
const art=createPreloader(list,compact,saveData);
let view=fallback,gl=null,failed=false,ready=0,frame=null,layoutDirty=true;
let wsReady=false,warmed=false,reel=null,pack=null;
fallback.ready.then(()=>{wsReady=true;});
const intro=createIntro({reduced,onFinish:()=>{
  noteInput();last=clock();
}});
if(!location.hash&&!reduced)intro.show();else fallback.start();

let blockedUntil=0,lastInput=clock(),ctaHeld=false,touching=false,mode='',textKey='',carIndex=-1,railWidth=60;
const noteInput=()=>{lastInput=clock();};
const plainName=i=>list[i].name;
const inform=i=>{live.textContent=plainName(i);};
const thumbs=list.map((ins,i)=>{
  const b=document.createElement('button');
  b.type='button'; b.className='tiny'; b.dataset.index=i;
  b.setAttribute('aria-label',ins.name);
  const a=new Image();a.alt='';a.src=ins.carouselStill;a.draggable=false;
  b.append(a);tracks.append(b);
  b.addEventListener('click',e=>{
    if(S.mode!=='product'||(e.detail&&clock()<railSuppress))return;
    if(selected()!==i)switchItem(i);
  });
  return b;
});
function assessLayout(){
  const w=innerWidth,h=innerHeight;
  const safe=Math.max(0,parseFloat(getComputedStyle(hero).paddingBottom)-h*.03);
  const css=document.body.style;
  const put=(key,v)=>css.setProperty('--'+key,v+'px');
  const rough=detailFrame(w,h,0,0,safe,S.k);
  product.dataset.layout=rough.name;
  product.dataset.chapter=S.k;
  put('copy-w',rough.text.w);put('centre-w',contentWidth(w,h));
  if(S.mode==='product')fitName(titleInk,rough.text.w);
  const headerBottom=logo.getBoundingClientRect().bottom;
  frame=detailFrame(w,h,rough.text.w,textBox.offsetHeight,safe,S.k,S.mode==='product'?headerBottom:0);
  const {subject:r}=frame;
  put('tabs-y',frame.tabY);put('tabs-h',frame.tabs);
  put('turn-y',frame.turnY);
  put('scene-top',r.y);put('scene-bottom',h-r.y-r.h);
  put('scene-fade',Math.max(14,Math.min(frame.fadeSize,r.h*.25)));
  put('copy-y',frame.text.y);
  put('rail-height',frame.rail.h);put('rail-bottom',frame.rail.b);put('rail-width',frame.rail.width);
  put('fade-bottom',frame.fadeBottom);put('fade-size',frame.fadeSize);
  const space=trackSpan=tracks.clientWidth;
  railWidth=Math.max(44,space/(space<270?4.84:space<560?5.18:7.18));
  put('slot',railWidth);
  fallback.setFrame(frame);
  gl?.setFrame(frame);
  layoutDirty=false;
}
function resize(){
  if(!intro.active||backdrop.dataset.painted)paintStudio(backdrop,innerWidth,innerHeight);
  intro.resize();fallback.setSize(innerWidth,innerHeight);
  gl?.setSize(innerWidth,innerHeight);
  assessLayout();
}
let previousRail=NaN,previousSlot=NaN,trackSpan=0;
function updateRail(){
  const row=railDrag?.active?railDrag.row:S.row;
  if(row===previousRail&&previousSlot===railWidth)return;
  previousRail=row;previousSlot=railWidth;
  for(let i=0;i<N;i++){
    const b=thumbs[i],p=railPose(i,row,N,railWidth,trackSpan);
    b.style.transform='translate3d(calc(-50% + '+p.x.toFixed(3)+'px),'+p.y.toFixed(2)+'px,0) scale('+p.scale.toFixed(4)+')';
    b.style.opacity=p.alpha.toFixed(3);
    b.style.setProperty('--glint',p.glint.toFixed(3));
  }
}
function syncEdition(){
  const i=S.tr.i,item=list[i],choice=selectedFinishes[i];
  art.anticipate(i,choice,S.k,view===fallback);
  product.dataset.edition=finishes[choice];
  for(let j=0;j<coatings.length;j++){
    const current=j===choice;
    coatings[j].setAttribute('aria-pressed',String(current));
    coatings[j].tabIndex=current?0:-1;
  }
  cases.hidden=S.k!==2;
  if(S.k===2)cases.textContent=item.name+' · '+names[choice]+'. Open and closed presentation cases. Drag horizontally to turn the tray.'+(reduced?'':' Tap the tray to pause or resume.');
}
function chooseEdition(choice){
  if(S.mode!=='product'||!finishes[choice])return;
  const i=selected(),ins=list[i];
  if(choice===selectedFinishes[i])return;
  selectedFinishes[i]=choice;
  thumbs[i].firstChild.src=editionFile(ins.carouselStill,choice);
  syncEdition();noteInput();
  live.textContent=ins.name+' · '+names[choice]+(choice===2?' · Silver and gold':'');
}
coatings.forEach((b,j)=>{
  b.addEventListener('click',()=>chooseEdition(j));
  const prepare=()=>{if(S.mode==='product')art.anticipate(selected(),j,S.k,view===fallback);};
  b.addEventListener('pointerenter',prepare);b.addEventListener('focus',prepare);
});
function refreshProduct(){
  const {i}=S.tr,ins=list[i],sec=ins.sections[S.k];
  btns.forEach((b,k)=>{
    b.textContent=ins.sections[k].label;
    if(k===S.k)b.setAttribute('aria-current','step');
    else b.removeAttribute('aria-current');
    b.tabIndex=k===S.k?0:-1;
  });
  thumbs.forEach((b,j)=>{
    if(i===j)b.setAttribute('aria-current','true');
    else b.removeAttribute('aria-current');
    b.tabIndex=i===j?0:-1;
    b.setAttribute('aria-label',plainName(j));
  });
  product.classList.toggle('profile',S.k===2);
  syncEdition();
  $('#turn-btn').hidden=S.k!==2;
  live.textContent=ins.name+'. '+names[selectedFinishes[i]]+'. '+sec.copy;
  document.title=ins.name+' | Memento Dental';
  layoutDirty=true;
}
const titleInk=$('#d-head'),titleLabel=$('#d-head span'),bodyInk=$('#d-copy');
let caption='',captionMode='';
function syncCaption(tr){
  const phase=productPhase(tr),ins=list[phase.index],sec=ins.sections[S.k];
  const key=ins.id+'/'+S.k;
  const moving=tr.switching&&tr.t<1&&!reduced;
  if(moving&&captionMode!=='switch')bodyInk.getAnimations?.().forEach(a=>a.cancel());
  if(caption!==key){
    const sameName=titleLabel.textContent===ins.name;
    titleLabel.textContent=ins.name;bodyInk.textContent=sec.copy;
    caption=key;layoutDirty=true;
    if(sameName&&!moving&&!reduced){
      bodyInk.getAnimations?.().forEach(a=>a.cancel());
      bodyInk.animate?.([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
        {duration:395,easing:'cubic-bezier(.22,.74,.15,1)'});
    }
  }
  if(moving||captionMode==='switch'){
    for(const ink of [titleInk,bodyInk]){
      ink.style.opacity=moving?phase.alpha.toFixed(3):'';
    }
    captionMode=moving?'switch':'';
  }
}
function sync(){
  const m=S.mode,changing=m!==mode,tr=S.tr;
  if(changing){
    // A held click, Tab focus or pointer capture must not leak to a new scene.
    if(document.activeElement===logo)logo.blur();
    if(m!=='product'){
      btns.forEach(b=>b.removeAttribute('aria-current'));
      thumbs.forEach(b=>b.removeAttribute('aria-current'));
      coatings.forEach(b=>b.setAttribute('aria-pressed','false'));
      railDrag=null;railSuppress=0;
    }
    document.body.dataset.mode=m; mode=m;
    logo.disabled=m==='hero'&&S.pTarget===0&&reduced;
    logo.setAttribute('aria-label',m==='hero'&&!reduced?'Memento Dental, replay intro':'Memento Dental, return to the workstation');
    studio.hidden=m!=='hero';
    hero.inert=m!=='hero';product.inert=m!=='product';car.inert=m!=='carousel';
    ctaHeld=false;noteInput();
    if(m!=='product'){document.title='Memento Dental — Instrument collection';textKey='';caption='';}
    if(m==='carousel')carIndex=-1;
    if(m==='product')layoutDirty=true;
  }
  if(m==='hero'){
    const moving=S.p>.085;
    hero.classList.toggle('depart',moving);
    logo.disabled=S.pTarget===0&&reduced;
    const returning=S.pTarget>0||moving;
    const label=returning||reduced?'Memento Dental, return to the workstation':'Memento Dental, replay intro';
    if(logo.getAttribute('aria-label')!==label)logo.setAttribute('aria-label',label);
    studio.classList.toggle('depart',moving);
    enter.tabIndex=moving?-1:0;
  }
  if(m==='carousel'){
    const i=center();
    if(carIndex!==i){
      const quiet=reduced||S.dragging;
      if(changing||quiet||S.glide)inform(i);else live.textContent='';
      carIndex=i;
      if(view===fallback)art.anticipate(i,selectedFinishes[i],-1,true);
      revealName(nameEl,plainName(i),{reduced:quiet});
      viewButton.setAttribute('aria-label','Open '+plainName(i));
    }
  }
  if(m==='product'){
    if(textKey!==tr.id){textKey=tr.id; refreshProduct();}
    syncCaption(tr);
    const conceal=!reduced&&!tr.switching&&tr.from===null&&tr.t<.47;
    product.classList.toggle('changing',conceal);
    if(layoutDirty)assessLayout();
    updateRail();
  }
}
const route=()=>list.findIndex(x=>'#'+x.id===location.hash);
function setUrl(i,replace=false){
  const hash=i===null?'#instruments':'#'+list[i].id;
  if(location.hash===hash)return;
  if(i===null&&history.state?.fromCollection){
    history.back();
    return;
  }
  const fromCollection=i!==null&&(!replace?location.hash==='#instruments':!!history.state?.fromCollection);
  history[replace?'replaceState':'pushState']({showroom:true,fromCollection},'',hash);
}
function begin(){
  noteInput();if(S.mode!=='hero')return;
  travel(S,1,reduced?0:Math.max(300,(1-S.p)*1630),clock());
}
function home(){
  cancelScroll(); noteInput();
  if(S.mode==='product')S.row=S.rowTarget=nearest(selected(),S.row,N);
  S.glide=null;S.spin=S.spinTarget=0;
  travel(S,0,reduced?0:Math.max(360,S.p*1440),clock());
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
}
function open(i=center(),k=0,replace=false){
  cancelScroll();noteInput();
  if(S.mode==='hero')S.row=S.rowTarget=i;
  transition(S,i,k,N,clock(),reduced);
  blockedUntil=clock()+(reduced?110:470);
  setUrl(i,replace);
}
function switchItem(i){
  if(S.mode!=='product'||S.tr.i===i)return;
  const refocus=document.body.classList.contains('keyboard')&&tracks.contains(document.activeElement);
  open(i,S.k,true);
  if(refocus)thumbs[i].focus({preventScroll:true});
}
function returnToRow(next=false){
  if(S.mode!=='product')return;
  cancelScroll();noteInput();transition(S,S.tr.i,null,N,clock(),reduced,next);
  blockedUntil=clock()+(reduced?100:630);
  setUrl(null,true);
}
function goTo(k){
  if(S.mode!=='product'||k===S.k)return;
  cancelScroll();noteInput();transition(S,S.tr.i,k,N,clock(),reduced);
  blockedUntil=clock()+(reduced?120:455);
}
function step(dir){
  if(S.mode!=='product') return;
  cancelScroll();noteInput();advanceDetail(S,dir,N,clock(),reduced);
  if(S.mode==='carousel')setUrl(null,true);
  blockedUntil=clock()+(reduced?120:480);
}
function gotoRow(target,ms=550){
  if(S.mode!=='carousel')return;
  cancelScroll();noteInput();focusRow(S,target,reduced?0:ms,clock());
}
function shift(d){
  if(S.mode==='product')switchItem(wrap(selected()+d,N));
  else gotoRow(Math.round(S.rowTarget)+d);
}
function readUrl(){
  if(intro.active&&location.hash)intro.finish();
  const i=route();
  if(i>=0){open(i,0,true);return;}
  if(location.hash==='#instruments'){
    if(S.mode==='product')returnToRow();
    else if(S.mode==='hero'){S.p=S.pTarget=1;S.travel=null;S.mode='carousel';}
  }else if(S.mode==='product'){returnToRow();}
  else if(S.mode==='carousel')home();
}
window.addEventListener('popstate',readUrl);
const bind=(sel,fn)=>$(sel).addEventListener('click',fn);
function replay(){
  if(S.mode!=='hero'||reduced)return;
  Object.assign(S,createState(),{finishes:selectedFinishes});S.row=S.rowTarget=first;intro.practical(null);reel=null;
  fallback.rewind();gl?.restart();view=fallback;document.body.classList.remove('gl');
  fallback.render(S,0);intro.show();
}
bind('#logo',()=>S.mode==='hero'&&S.pTarget===0&&S.p<=.085?replay():home());
bind('#enter-btn',begin);
bind('#view-btn',()=>{if(S.mode==='carousel')open(carIndex<0?center():carIndex);});
bind('#back-btn',()=>returnToRow());bind('#finish-btn',()=>returnToRow(true));
function toggleTurn(){
  noteInput();
  S.paused=!S.paused;S.pauseUntil=0;
  live.textContent=S.paused?'Rotation paused.':'Rotation resumed.';
}
function turnBy(angle){
  S.spinTarget+=angle;S.pauseUntil=clock()+1750;
}
bind('#turn-btn',()=>{noteInput();turnBy(Math.PI/2);});
btns.forEach((b,k)=>b.addEventListener('click',()=>goTo(k)));
for(const el of [car,product,hero,$('header')]){
  el.addEventListener('focusin',noteInput);
}
viewButton.addEventListener('pointerdown',()=>{ctaHeld=true;});
for(const event of ['pointerup','pointercancel','blur'])
  window.addEventListener(event,()=>{ctaHeld=false;});
document.addEventListener('visibilitychange',()=>{ctaHeld=false;last=clock();noteInput();});
window.addEventListener('resize',resize);
// Focus styling belongs to deliberate keyboard navigation. A pointer
// or a wheel interaction cancels the last keyboard highlight immediately.
function pointerMode(){
  document.body.classList.remove('keyboard');
  const focus=document.activeElement;
  if(focus?.matches('button'))focus.blur();
}
window.addEventListener('pointerdown',pointerMode,{capture:true,passive:true});
window.addEventListener('wheel',pointerMode,{capture:true,passive:true});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  const k=e.key,onButton=e.target.closest('button');
  if(S.mode==='product'&&S.k===2&&k===' '&&!onButton&&!reduced){
    e.preventDefault();if(!e.repeat)toggleTurn();return;
  }
  if(k==='Tab'||k.startsWith('Arrow'))document.body.classList.add('keyboard');
  if(intro.active){
    if(['Enter',' ','ArrowDown','ArrowUp','PageDown','PageUp'].includes(k))e.preventDefault();
    return;
  }
  const y=k==='ArrowDown'||k==='PageDown'?1:k==='ArrowUp'||k==='PageUp'?-1:0;
  const x=k==='ArrowRight'?1:k==='ArrowLeft'?-1:0;
  const action=!onButton&&(k==='Enter'||k===' ');
  if(!(x||y||action||k==='Escape'||k==='Backspace'))return;
  e.preventDefault();noteInput();
  if(e.repeat&&!x)return;
  if(S.mode==='hero'){
    if(y>0||action)begin();else if(y<0||k==='Escape')home();
  }else if(S.mode==='carousel'){
    if(x)shift(x);
    else if(action||y>0)open(center());
    else if(y<0||k==='Escape')home();
  }else if(k==='Escape'||k==='Backspace')returnToRow();
  else if(y||action)step(y||1);
  else if(x){
    if(swatches.contains(e.target)){
      const j=wrap(selectedFinishes[selected()]+x,3);chooseEdition(j);coatings[j].focus({preventScroll:true});
    }else if(chapters.contains(e.target)){const j=wrap(S.k+x,3);goTo(j);btns[j].focus({preventScroll:true});}
    else if(S.k===2&&!rail.contains(e.target))turnBy(x*Math.PI/6);
    else shift(x);
  }
});

// One threshold per gesture. Momentum from the display never opens the first instrument.
let wheel={t:-1000,len:0,total:0,locked:false,dir:0},snap=0;
function cancelScroll(){clearTimeout(snap);snap=0;}
function scrub(p){S.travel=null;S.pTarget=clamp(p,0,1);if(reduced)S.p=S.pTarget;}
function pullBack(initial){
  S.mode='hero';S.p=S.pTarget=1;S.tr=null;S.presence=1;
  S.glide=null;S.rowTarget=S.row;
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  scrub(reduced?0:1-initial);
}
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  if(intro.active){
    wheel.locked=true;wheel.t=wheel.start=clock();wheel.dir=Math.sign(e.deltaY);
    return;
  }
  if(touching||railDrag)return;
  const t=clock(),units=e.deltaMode===1?26:e.deltaMode===2?innerHeight:1;
  const dx=e.deltaX*units,dy=e.deltaY*units,hor=Math.abs(dx)>Math.abs(dy)*1.25;
  const delta=hor?dx:dy,len=Math.abs(delta);
  if(len<.2)return;
  const dir=Math.sign(delta);
  const fresh=t-wheel.t>175||(len>21&&dir!==wheel.dir)||(t-wheel.start>380&&len>24&&len>wheel.len*2.6);
  if(fresh){wheel={start:t,total:0,locked:false,dir};}
  wheel.len=len;wheel.t=t;
  noteInput();
  if(wheel.locked)return;
  wheel.total+=delta;
  if(S.mode==='hero'){
    if(hor)return;
    if(reduced){if(wheel.total>28){begin();wheel.locked=true;}return;}
    scrub(S.pTarget+dy/(Math.max(525,innerHeight)*1.18));
    if(S.pTarget>.965)scrub(1);
    return;
  }
  if(hor&&S.mode==='carousel'){
    S.glide=null;S.row=S.rowTarget=S.row+dx/rowSlot();
    cancelScroll();snap=setTimeout(()=>gotoRow(S.row,330),130);return;
  }
  if(hor&&S.mode==='product'&&S.k===2&&!rail.contains(e.target)){turnBy(dx*.008);return;}
  if(Math.abs(wheel.total)<32)return;
  wheel.locked=true;
  if(t<blockedUntil)return;
  if(hor||rail.contains(e.target))shift(dir);
  else if(S.mode==='product')step(dir);
  else if(dir>0)open();else pullBack(Math.abs(wheel.total)/(innerHeight*1.18));
},{passive:false});

let gesture=null,railDrag=null,railSuppress=0;
function slotHit(x,y){
  return nearestSlot(view.slotsPx(S),x,y);
}
const cursor=createPointer($('#cursor'),(zone,x,y)=>{
  if(railDrag?.active)return 'drag';
  if(zone==='control')return 'control';
  if(zone==='rail')return 'drag';
  if(zone!=='stage'||intro.active)return 'point';
  if(S.mode==='hero')return view.overDisplay(x,y)?'view':'point';
  if(S.mode==='carousel'){
    if(gesture?.axis==='x'||S.dragging)return 'drag';
    const hit=slotHit(x,y);
    return hit?'view':'drag';
  }
  const r=frame?.subject;
  return S.k===2&&r&&y>=r.y&&y<=r.y+r.h&&x>=r.x&&x<=r.x+r.w?'rotate':'point';
});
function dragStart(e){
  const t=clock();
  return {id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,t,velocity:0,axis:'',row:S.row,spin:S.spinTarget,p:S.p,mode:S.mode};
}
function dragUpdate(g,e){
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.axis&&Math.hypot(dx,dy)>7)g.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  const t=clock();
  if(t>g.t){g.velocity=g.velocity*.65+.35*(e.clientX-g.lastX)/Math.max(8,t-g.t);g.lastX=e.clientX;g.t=t;}
  return {dx,dy};
}
stage.addEventListener('pointerdown',e=>{
  if(e.button>0||gesture||!e.isPrimary)return;
  cancelScroll();touching=true;noteInput();gesture=dragStart(e);
  stage.setPointerCapture(e.pointerId);
  if(S.mode==='carousel'){
    // Lock the actual instrument at press time, even while the belt moves.
    gesture.hit=slotHit(e.clientX,e.clientY);
    if(S.glide){gesture.paused=true;S.glide=null;S.rowTarget=S.row;}
  }
});
stage.addEventListener('pointermove',e=>{
  const g=gesture;
  if(!g||e.pointerId!==g.id)return;
  const {dx,dy}=dragUpdate(g,e);
  if(!g.axis||g.used)return;
  if(g.mode==='hero'&&S.mode==='hero'&&g.axis==='y'){
    if(reduced){if(dy<-38){begin();g.used=true;}}else scrub(g.p-dy/(innerHeight*.72));
  }else if(g.mode==='carousel'&&g.axis==='x'&&S.mode==='carousel'){
    S.dragging=true;S.glide=null;S.row=S.rowTarget=g.row-dx/rowSlot();
  }else if(g.mode==='carousel'&&g.axis==='y'){
    if(S.mode==='hero'){if(!reduced)scrub(1-(dy-20)/(innerHeight*.72));return;}
    if(clock()<blockedUntil)return;
    if(dy<-44){g.used=true;open();}
    else if(dy>26)pullBack((dy-20)/(innerHeight*.72));
  }else if(g.mode==='product'&&S.mode==='product'){
    if(g.axis==='x'&&S.k===2){g.rotated=true;S.spinTarget=g.spin+dx*.012;}
    else if(g.axis==='x'&&Math.abs(dx)>54){g.used=true;shift(dx<0?1:-1);}
    else if(g.axis==='y'&&Math.abs(dy)>44&&clock()>=blockedUntil){g.used=true;step(dy<0?1:-1);}
  }
});
function finishGesture(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  gesture=null;touching=false;noteInput();
  const tap=!g.axis&&e.type==='pointerup'&&!g.used&&S.mode===g.mode;
  const v=clock()-g.t>85||reduced||e.type==='pointercancel'?0:g.velocity;
  if(g.rotated){turnBy(clamp(v*.54,-1.7,1.7));return;}
  if(tap&&S.mode==='product'&&S.k===2&&!reduced){
    const r=frame.subject;
    if(g.x>=r.x&&g.x<=r.x+r.w&&g.y>=r.y&&g.y<=r.y+r.h){
      toggleTurn();
    }
    return;
  }
  if(S.dragging){S.dragging=false;gotoRow(fling(S.row,-v,rowSlot(),N),410);return;}
  if(S.mode==='hero'){
    if(tap)begin();
    else if(g.axis==='y'&&!reduced){
      if(S.pTarget>.86||(g.y-e.clientY>innerHeight*.28&&clock()-g.t<85))travel(S,1,640,clock());
      else if(S.pTarget<.075)scrub(0);
    }
  }else if(tap&&S.mode==='carousel'){
    if(g.hit)open(g.hit.i);
    else if(g.paused)gotoRow(S.row);
  }else if(g.paused&&S.mode==='carousel')gotoRow(S.row);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,finishGesture);
tracks.addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary)return;
  if(railDrag||S.mode!=='product')return;
  railSuppress=0;noteInput();
  railDrag=dragStart(e);railDrag.start=railDrag.row=S.row;
  railDrag.wasMoving=!!S.glide;
  S.glide=null;S.rowTarget=S.row;
  // Capture from the first press, including the empty gaps. A cancellation
  // outside the ribbon must never leave the old virtual row active.
  tracks.setPointerCapture(e.pointerId);
  railDrag.hit=e.target.closest('.tiny')?.dataset.index;
});
tracks.addEventListener('pointermove',e=>{
  const g=railDrag;if(!g||g.id!==e.pointerId)return;
  if(e.target!==tracks&&!tracks.contains(e.target))return;
  const {dx}=dragUpdate(g,e);
  if(g.axis==='x'){
    g.active=true;
    g.row=g.start-dx/railWidth;
  }
});
function finishRail(e){
  const g=railDrag;if(!g||g.id!==e.pointerId)return;
  railDrag=null;
  if(S.mode!=='product')return;
  noteInput();
  railSuppress=clock()+230;
  const cancelled=e.type!=='pointerup';
  if(!g.active){
    if(!cancelled&&!g.axis&&g.hit!=null&&Number(g.hit)!==selected())switchItem(Number(g.hit));
    else if(g.wasMoving)focusRow(S,nearest(selected(),S.row,N),reduced?0:315,clock());
    return;
  }
  const v=clock()-g.t>85||reduced||cancelled?0:g.velocity;
  S.row=g.row;
  const dest=cancelled?nearest(selected(),S.row,N):fling(g.row,-v,railWidth,N);
  const i=wrap(dest,N);
  if(selected()!==i)switchItem(i);
  const ms=reduced?0:clamp(235+Math.abs(dest-g.row)*124,240,610);
  focusRow(S,dest,ms,clock(),-v/railWidth);

}
for(const type of ['pointerup','pointercancel','lostpointercapture'])tracks.addEventListener(type,finishRail);

let last=clock();
function loseGL(err){
  if(err)console.warn('Continuing with the catalogue renders.',err);
  if(failed)return;
  failed=true;gl=null;pack?.cancel();pack=null;
  if(reel!==fallback)reel=null;
  view=fallback;
  document.body.classList.remove('gl');
  if(!intro.active)fallback.settle();
  textKey='';layoutDirty=true;
}
let lastDraw=-Infinity,lastStill='';
function prepareOpening(now){
  if(document.hidden)return;
  // A ready WebGL view wins at the cut. When bandwidth is limited the
  // synchronized film carries the same movement while the models continue.
  const real=!!gl?.collectionReady&&ready===N;
  if(real&&!warmed&&!reel){
    try{
      gl.alignIntro(4);gl.render(S,0,now,true);gl.restart();warmed=true;
    }catch(error){loseGL(error);}
  }
  const motion=fallback.openPose&&fallback.readyForFilm;
  const phase=intro.frame(clock(),(real&&warmed)||motion||wsReady);
  if(!phase)return;
  if(!reel){
    const movie=motion;
    reel=real&&gl&&warmed?gl:fallback;
    if(reel===fallback){
      if(!movie)fallback.settle();
      else fallback.start();
    }
    view=reel;document.body.classList.toggle('gl',reel===gl);
  }
  const dt=Math.min(.085,Math.max(0,(now-last)/1000));
  advanceCollection(S,dt,reduced,false);
  try{
    if(reel===gl){gl.alignIntro(phase.time);gl.render(S,0,now,true);}
    else fallback.render(S,dt);
    intro.practical(reel.lamp);
  }catch(error){
    if(reel!==fallback){loseGL(error);fallback.settle();}
    else throw error;
  }
  if(phase.done){
    if(reel===fallback)fallback.settle();
    intro.finish();reel=null;lastDraw=-Infinity;lastStill='';
  }
}
function tick(now){
  if(intro.active){
    prepareOpening(now);
    last=now;requestAnimationFrame(tick);return;
  }
  const dt=Math.max(.0001,Math.min(.085,(now-last)/1000));
  last=now;
  const before=S.mode;
  updateMotion(S,now,dt,reduced);
  if(before==='hero'&&S.mode==='carousel'){
    if(gesture)gesture.used=true;
    wheel.locked=true;blockedUntil=now+350;
    setUrl(null,true);noteInput();
  }
  advanceTray(S,now,dt,reduced,touching||document.hidden||!!railDrag);
  advanceCollection(S,dt,reduced,S.mode==='carousel'&&(touching||ctaHeld||!!snap));
  // Do not change rendering paths halfway through a pinch, drag or camera
  // movement. The screen and the collection use the same persistent row.
  const safeToChange=!touching&&!S.travel&&!S.dragging&&!S.glide&&
    (S.mode!=='hero'||S.p===0)&&(S.mode!=='product'||S.tr?.t>=1);
  const in3d=gl&&!failed&&gl.collectionReady&&(gl===view||safeToChange);
  const desired=in3d?gl:fallback;
  if(view!==desired){
    if(!in3d&&view===gl)fallback.settle();
    if(in3d){
      fallback.releaseTurn();gl.alignIntro(4.15);
      // A late 3D hand-off must not reveal a different finish for one frame.
      gl.primeFinishes(selectedFinishes);
    }
    lastDraw=-Infinity;lastStill='';view=desired;document.body.classList.toggle('gl',!!in3d);
    textKey='';layoutDirty=true;
  }
  const resized=layoutDirty;
  sync();
  cursor.refresh(now);
  if(S.mode!=='hero')intro.practical(null);
  const still=S.mode==='hero'&&S.p===S.pTarget&&!S.travel&&!touching;
  const idle=now-lastInput>1300&&((still&&view.settled)||
    (S.mode==='product'&&(S.k!==2||S.paused)&&S.tr.t===1&&S.spin===S.spinTarget&&now-lastInput>2700)||
    (S.mode==='carousel'&&!S.glide&&!touching&&(!S.tr||S.tr.t===1)));
  // Pause static/reduced-motion views and throttle idle motion. Keep the
  // highest cadence while dragging, rotating, or crossing the display.
  const key=reduced?[S.mode,S.id,S.row,S.k,S.p,S.spin,selectedFinishes[selected()],ready,innerWidth,innerHeight].join('/'):'';
  const skipStatic=reduced&&key===lastStill&&!resized;
  const skipIdle=!reduced&&!resized&&idle&&now-lastDraw<(S.mode==='product'?(view===fallback&&S.k===2?120:31):still?31:0);
  const drawTime=Math.min(.085,Math.max(.0001,(now-lastDraw)/1000));
  if(skipStatic||skipIdle){requestAnimationFrame(tick);return;}
  lastStill=key;lastDraw=now;
  try{view.render(S,drawTime,now,idle&&S.mode!=='carousel');}catch(e){if(view!==fallback){loseGL(e);fallback.render(S,dt);}else throw e;}
  if(S.mode==='hero')intro.practical(view.lamp);
  requestAnimationFrame(tick);
}
const refreshType=()=>{layoutDirty=true;};
document.fonts?.ready.then(refreshType);
document.fonts?.addEventListener?.('loadingdone',refreshType);
resize();readUrl();sync();fallback.render(S,0);
if(intro.active){
  // Let the first text paint before filling the high-DPI studio canvas.
  requestAnimationFrame(()=>setTimeout(()=>paintStudio(backdrop,innerWidth,innerHeight),0));
}
document.body.classList.remove('boot');requestAnimationFrame(tick);
if(query.has('debug'))window.__md={S,get models(){return ready},get frame(){return frame},get renderer(){return view.kind}};
async function activate(){
  if(query.has('nowebgl')||saveData){loseGL();return;}
  try{
    const context=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'high-performance'});
    if(!context||(!context.getExtension('EXT_color_buffer_float')&&!context.getExtension('EXT_color_buffer_half_float'))){loseGL();return;}
    const name=context.getParameter(context.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||context.RENDERER);
    if(/swiftshader|llvmpipe|software rasterizer/i.test(name)){loseGL();return;}
    const initial=route()<0?first:route();
    pack=prepareModels(catalog,compact,initial);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();loseGL();});
    const {createGLView}=await import('./gl.js');
    if(failed)return;
    const candidate=await createGLView({canvas,context,catalog,reduced,compact,initial,pack,
      invalidate:()=>{lastStill="";lastDraw=-Infinity;},onInstrumentReady:()=>ready++,onError:loseGL});
    if(failed)return;gl=candidate;
    gl.setSize(innerWidth,innerHeight);gl.setFrame(frame);
  }catch(e){loseGL(e);}
}
if(intro.active)requestAnimationFrame(()=>setTimeout(activate,0));
else activate();
