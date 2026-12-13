// Reveal complete text runs. Individual letters have no clipping boxes
// and the browser retains kerning, descenders and contextual shaping.
export function revealName(el,text,{reduced=false}={}){
  el.getAnimations?.().forEach(a=>a.cancel());
  el.textContent=text;
  if(reduced||!el.animate)return;
  el.animate([{opacity:0,transform:'translateY(.14em)',filter:'blur(3px)'},
              {opacity:1,transform:'translateY(0)',filter:'blur(0px)'}],
    {duration:395,easing:'cubic-bezier(.16,1,.3,1)'});
}

// 04 Taglio. Only the artwork changes scale. Position is never interpolated.
export function createPointer(el, resolve){
  const native=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let active=false,ready=false,x=0,y=0,zone='',last=0;
  // Until all four variants can be painted, keep the platform cursor.
  Promise.all([...el.querySelectorAll('img')].map(img=>img.decode()))
    .then(()=>{ready=true;}).catch(()=>{});
  function hide(){
    if(!active)return;
    document.body.classList.remove('custom');
    el.dataset.state='off';
    active=false;
  }
  function update(){
    const state=resolve(zone,x,y);
    if(el.dataset.state!==state)el.dataset.state=state;
  }
  function point(e){
    if(e.pointerType!=='mouse'||!ready||native.matches||document.hidden)return hide();
    if(e.type==='pointerover'&&!active)return;
    const target=e.target;
    zone=target.closest('button')?'control':target.closest('#tracks')?'rail':
      target.closest('#stage')?'stage':'point';
    x=e.clientX;y=e.clientY;
    el.style.transform='translate3d('+x+'px,'+y+'px,0)';
    update();
    last=performance.now();
    if(!active){document.body.classList.add('custom');active=true;}
  }
  for(const name of ['pointermove','pointerdown','pointerup','pointerover'])
    window.addEventListener(name,point,{passive:true});
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget)hide();});
  window.addEventListener('pointercancel',hide);
  window.addEventListener('blur',hide);
  window.addEventListener('keydown',hide);
  document.addEventListener('visibilitychange',hide);
  native.addEventListener('change',hide);
  // A moving monitor or a new instrument may pass under a stationary mouse.
  // Reuse the showroom clock and skip the check on controls.
  return {refresh(now){
    if(!active||zone!=='stage'||now-last<48)return;
    last=now;update();
  }};
}
