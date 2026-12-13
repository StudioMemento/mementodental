// Orthographic software path. Project the plate, rims, hinges and two
// parallel boxes each draw. The instrument inlay is a GL render made from
// the same mesh at the same local roll, independent of the screen angle.
import {kit,projection} from './precision.js';
import {caseFile,editionFile} from './finishes.js';
import {inserts} from './inserts.js';

function gradient(g,stops){
  stops.forEach(([at,col])=>g.addColorStop(at,col));return g;
}
function rim(c,x,y,w,rotation){
  const u=w*Math.cos(rotation),v=w*Math.sin(rotation);
  return gradient(c.createLinearGradient(x-u,y-v,x+u,y+v),
   [[0,'#383c41'],[.083,'#e5e6e9'],[.15,'#696b6f'],[.257,'#3d4044'],[.37,'#a4a8ae'],
    [.56,'#515458'],[.69,'#c7cace'],[.76,'#65686c'],[.90,'#3f4245'],[1,'#c7cbd0']]);
}
function path(c,w,h,r){
  c.beginPath();c.roundRect(-w/2,-h/2,w,h,r);
}
function face(c,w,h,r,color){
  path(c,w,h,r);c.fillStyle=color;c.fill();
}
function bitmap(c,img,w,h,r,fill){
  c.save();
  path(c,w,h,r);
  c.fillStyle=fill;c.fill();
  if(img){c.clip();c.drawImage(img,-w/2,-h/2,w,h);}
  c.restore();
}
export function paintAssembly(c,frame,item,edition,angle,art){
  const p=kit(item.id), f=projection(frame,p,angle,true);
  const {w,d,L,b,cover,z,front,rear,a,hinge}=p;
  const u=f.unit;
  const tone=edition===2?'#e1be87':'#a3abb4';
  const rough=rim(c,0,0,w*.51,.21+Math.sin(angle)*.6);
  function basis(y,h,rot=0,lateral=0){
    const C=Math.cos(rot),S=Math.sin(rot);
    c.transform(u*f.c,-u*f.a*f.s,u*f.s*C,u*(f.a*f.c*C+f.b*S),
                f.x+u*(lateral*f.c-f.s*y),f.y-u*(f.a*(lateral*f.s+f.c*y)+f.b*h));
  }
  function plane(y,h,draw,rot=0,x=0){
    c.save();basis(y,h,rot,x);draw();c.restore();
  }
  // Loft the side from its two end profiles, with the rim drawn last.
  // Tessellate rounded ends and draw only the visible side of each band.
  function wall(w,d,r,y,h,top,fill,rot=0,base=0){
    const C=Math.cos(rot),S=Math.sin(rot);
    const dx=u*f.s*S*(top-h);
    const dy=u*(f.a*f.c*S-f.b*C)*(top-h);
    const pts=[];
    for(let i=0;i<4;i++){
      const sideX=(i===0||i===3?1:-1)*(w/2-r),sideY=(i<2?1:-1)*(d/2-r);
      for(let j=0;j<=10;j++){
        const theta=(i+j/10)*Math.PI/2;
        const x=sideX+r*Math.cos(theta),v=sideY+r*Math.sin(theta);
        const t=y+C*v-S*h;
        pts.push([f.x+u*(f.c*x-f.s*t),f.y-u*((f.s*x+f.c*t)*f.a+(base+h*C+v*S)*f.b)]);
      }
    }
    const coords=[];
    for(let i=0;i<pts.length;i++){
      const [x,y]=pts[i],[X,Y]=pts[(i+1)%pts.length];
      if((X-x)*dy-(Y-y)*dx<0)coords.push(i);
    }
    if(!coords.length)return;
    const k=coords.findIndex((v,i)=>!coords.includes((v+pts.length-1)%pts.length));
    const list=coords.slice(k).concat(coords.slice(0,k));
    list.push((list.at(-1)+1)%pts.length);
    c.beginPath();
    for(const n of list)c.lineTo(...pts[n]);
    for(const n of list.reverse())c.lineTo(pts[n][0]+dx,pts[n][1]+dy);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  c.save();
  c.lineJoin='round';
  const metal=rim(c,f.x,f.y,u*w*.5,.13);
  plane(0,-.05,()=>face(c,w-.02,d-.02,.151,'#57595e'));
  wall(w,d,.162,0,-.05,.05,metal);
  plane(0,.05,()=>{
    face(c,w,d,.162,rough);
    path(c,w-.012,d-.012,.156);
    c.lineWidth=.004;c.strokeStyle='#e2e4e6';c.stroke();
    face(c,w-.038,d-.038,.143,'#24262b');
    face(c,w-.045,d-.045,.139,rough);
  });
  // The sewn pad lies in a shallow recess.
  plane(0,.017,()=>bitmap(c,art[0],w-.103,d-.103,.11,'#484b51'));
  function base(y,closed){
    const size=closed?z+cover:z;
    const Y=y;
    const side=gradient(c.createLinearGradient(f.x-u*L*.55,f.y,f.x+u*L*.55,f.y+u*.48),
      [[0,'#171a1d'],[.27,'#414349'],[.42,'#171a1f'],[.74,'#0b0d12'],[1,'#282d34']]);
    plane(Y,.002,()=>face(c,L,b,.057,'#08090c'));
    wall(L,b,.057,Y,.001,z-.014,side);
    wall(L,b,.057,Y,z-.014,z-.007,tone);
    wall(L,b,.057,Y,z-.007,size,'#191b1e');
    if(closed){
      wall(L,b,.057,Y,z+.008,size-.003,side);
      plane(Y,size,()=>{
        face(c,L,b,.057,tone);bitmap(c,art[1],L-.014,b-.014,.049,'#15171a');
        const beam=.75*Math.sin(angle+.4);
        const sheen=gradient(c.createLinearGradient(beam-.54,0,beam+.48,.24),
          [[0,'#ffffff00'],[.5,'#e3effb0b'],[1,'#ffffff00']]);
        face(c,L-.016,b-.016,.048,sheen);
      });
      return;
    }
    plane(Y,z,()=>{
      face(c,L,b,.057,rough);face(c,L-.014,b-.014,.05,'#b1b2b4');
      face(c,L-.024,b-.024,.045,'#08090c');face(c,L-.04,b-.04,.035,'#222327');
      c.beginPath();
      for(const [x,y] of inserts[p.id])c.lineTo(x/10000,-y/10000);
      c.closePath();c.lineWidth=.004;c.strokeStyle='#37383c';c.stroke();
      c.fillStyle='#07080b';c.fill();
    });
    plane(Y,p.toolZ+.012,()=>{
      if(art[3]){
        c.drawImage(art[3],-1.10,-.275,2.2,.55);
        if(p.id==='mouth-mirror'){
          const g=gradient(c.createLinearGradient(-1,-.11,-.775,.11),
            [[0,'#444851'],[.5+.26*Math.cos(angle),'#e8ebee'],[1,'#71777d']]);
          c.beginPath();c.ellipse(-.872,0,.108,.116,.11,0,2*Math.PI);
          c.fillStyle=g;c.fill();
        }
      }
    });
  }
  function lid(){
    for(const x of [-.79,.79]){
      plane(hinge,z,()=>{face(c,.158,.036,.009,tone);face(c,.05,.037,.006,'#2b2c2e')},0,x);
    }
    const Y=hinge+b/2*Math.cos(a),Z=z+b/2*Math.sin(a);
    const inside=f.a*Math.cos(a)+f.c*f.b*Math.sin(a)>0;
    wall(L,b,.057,Y,-cover,0,'#35383c',a,Z);
    if(inside){
      plane(Y,Z,()=>{
        face(c,L,b,.057,'#55585c');face(c,L-.01,b-.01,.052,'#090a0d');
        bitmap(c,art[2],L-.025,b-.025,.045,'#15161b');
      },a);
    }else{
      plane(Y+cover*Math.sin(a),Z-cover*Math.cos(a),()=>{
        face(c,L,b,.057,tone);
        bitmap(c,art[1],L-.015,b-.015,.047,'#181a1d');
      },a-Math.PI);
    }
  }
  if(f.c>=0){lid();base(rear,false);base(front,true);}
  else{base(front,true);base(rear,false);lid();}
  c.restore();
}

export function softwareTray(plate,compact){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.className='fb-tray';plate.append(canvas);
  let frame=null,key='',images=[],current,revision=0,last='',dpr=1;
  function paint(){
    if(!current||!frame||!c)return;
    const {item,edition,angle}=current,r=frame.subject;
    const change=angle+':'+revision;
    if(last===change)return;
    last=change;
    c.setTransform(dpr,0,0,dpr,-r.x*dpr,-r.y*dpr);
    c.clearRect(r.x,r.y,canvas.width/dpr,canvas.height/dpr);
    paintAssembly(c,frame,item,edition,angle,images);
  }
  function render(layout,item,edition,angle){
    if(frame!==layout){
      frame=layout;const r=frame.subject;
      dpr=Math.min(Math.max(1.38,devicePixelRatio),compact?2:2.1,Math.sqrt(1760000/(r.w*r.h)));
      canvas.width=Math.ceil(r.w*dpr);canvas.height=Math.ceil(r.h*dpr);
      Object.assign(canvas.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
      revision++;
    }
    current={item,edition,angle};
    const id=item.id+'-'+edition;
    if(id!==key){
      const p=kit(item.id),same=currentId===item.id;
      currentId=item.id;
      key=id;revision++;if(!same)images=[];
      const paths=[p.linen,caseFile(item,edition),p.lining,editionFile(item.sections[2].still,edition)];
      paths.forEach((url,j)=>{
        if(same&&(j===0||j===2)&&images[j])return;
        const im=new Image();im.decoding='async';
        im.onload=()=>{if(key===id){images[j]=im;revision++;paint();}};
        im.src=url;
      });
    }
    canvas.hidden=false;paint();
  }
  let currentId='';
  return {render,hide(){canvas.hidden=true;current=null;last='';images=[];key=currentId='';frame=null;canvas.width=canvas.height=1;}};
}

