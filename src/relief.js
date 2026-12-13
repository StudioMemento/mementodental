// Software inspection path. Reconstruct the camera-facing surface sampled
// from the actual mesh. Its neutral UVs match the high-resolution still.
// Each vertex moves in 3D about the original shaft, before perspective.
export function makeRelief(buffer,photo){
  const [nx,ny,ax,ay,az,bx,by,bz,W,H]=new Float32Array(buffer,0,10);
  const height=new Int16Array(buffer,40);
  if(nx!==360||ny!==225||height.length!==(nx+1)*(ny+1))throw Error('Incorrect inspection grid');
  const w=photo.width,h=photo.height,src=photo.data;
  const row=nx+1,n=row*(ny+1),indices=[],tris=[];
  const base=new Float32Array(n*9),screen=new Float32Array(n*4);
  const u=new Float32Array(n),v=new Float32Array(n);
  for(let i=0;i<n;i++){
    if(height[i]===-32768)continue;
    const gx=i%row,gy=(i/row)|0;
    const z=height[i]/6500;
    u[i]=gx*w/nx-.5;v[i]=gy*h/ny-.5;
    const X=(gx/nx-.5)*W*(1-z/7.6)-bx;
    const Y=(.5-gy/ny)*H*(1-z/7.6)-by,Z=z-bz;
    const s=X*ax+Y*ay+Z*az;
    // Rodrigues coefficients, invariant over the entire motion.
    base.set([bx+s*ax,by+s*ay,bz+s*az,X-s*ax,Y-s*ay,Z-s*az,
      ay*Z-az*Y,az*X-ax*Z,ax*Y-ay*X],i*9);
    indices.push(i);
    if(gx===nx||gy===ny||height[i+1]===-32768||height[i+row]===-32768||height[i+row+1]===-32768)continue;
    tris.push(i,i+1,i+row+1,i,i+row+1,i+row);
  }
  const points=new Uint32Array(indices),faces=new Uint32Array(tris);
  const rgba=new Uint8ClampedArray(w*h*4),clear=new Uint32Array(rgba.buffer);
  const depth=new Float32Array(w*h);
  function paint(angle){
    const c=Math.cos(angle),s=Math.sin(angle);
    clear.fill(0);depth.fill(-30);
    for(let i=0;i<points.length;i++){
      const index=points[i],j=index*9,q=index*4;
      const X=base[j]+c*base[j+3]+s*base[j+6];
      const Y=base[j+1]+c*base[j+4]+s*base[j+7];
      const Z=base[j+2]+c*base[j+5]+s*base[j+8];
      const f=7.6/(7.6-Z);
      screen[q]=w*(.5+X*f/W)-.5;screen[q+1]=h*(.5-Y*f/H)-.5;
      screen[q+2]=Z;
      screen[q+3]=1+Math.min(.18,Math.max(-.18,(Z-height[index]/6500)*1.65));
    }
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],d=faces[i+2];
      const A=4*a,B=4*b,D=4*d;
      const x=screen[A],y=screen[A+1],x1=screen[B],y1=screen[B+1],x2=screen[D],y2=screen[D+1];
      const m=x1-x,r=y1-y,p=x2-x,q=y2-y,det=m*q-p*r;
      if(det<.001)continue;
      const low=Math.max(0,Math.ceil(Math.min(y,y1,y2))),high=Math.min(h-1,Math.floor(Math.max(y,y1,y2)));
      const start=Math.max(0,Math.ceil(Math.min(x,x1,x2))),end=Math.min(w-1,Math.floor(Math.max(x,x1,x2)));
      const inv=1/det;
      for(let j=low;j<=high;j++)for(let k=start;k<=end;k++){
        const w1=((k-x)*q-(j-y)*p)*inv,w2=((j-y)*m-(k-x)*r)*inv,w0=1-w1-w2;
        if(w1<-.00001||w2<-.00001||w0<-.00001)continue;
        const id=j*w+k,z=screen[A+2]*w0+screen[B+2]*w1+screen[D+2]*w2;
        if(z<depth[id])continue;
        const U=Math.max(0,Math.min(w-1.0001,u[a]*w0+u[b]*w1+u[d]*w2));
        const V=Math.max(0,Math.min(h-1.0001,v[a]*w0+v[b]*w1+v[d]*w2));
        const ix=U|0,iy=V|0,fx=U-ix,fy=V-iy;
        const l=(iy*w+ix)*4,t=l+w*4;
        const l0=src[l+3]*(1-fx)*(1-fy),l1=src[l+7]*fx*(1-fy);
        const t0=src[t+3]*(1-fx)*fy,t1=src[t+7]*fx*fy;
        const alpha=l0+l1+t0+t1;
        if(alpha<1)continue;
        const light=(screen[A+3]*w0+screen[B+3]*w1+screen[D+3]*w2)/alpha;
        const dst=id*4;
        depth[id]=z;rgba[dst+3]=alpha;
        for(let luma=0;luma<3;luma++){
          rgba[dst+luma]=(src[l+luma]*l0+src[l+4+luma]*l1+src[t+luma]*t0+src[t+4+luma]*t1)*light;
        }
      }
    }
    return rgba;
  }
  return paint;
}
