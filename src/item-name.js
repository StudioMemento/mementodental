// Optical sizing for a single instrument name. Measure the actual contours,
// excluding the space before the first letter and after the last one.
// This is called only on text changes, font loading and layout updates.
const sample=512;
const tracking=-.052;
const weight=370;
let context;

export function opticalName(metrics,count,width){
  const before=metrics.actualBoundingBoxLeft??0;
  const after=metrics.actualBoundingBoxRight??metrics.width;
  const advance=before+after+Math.max(count-1,0)*tracking*sample;
  const scale=width/Math.max(1,advance);
  const size=sample*scale;
  const asc=metrics.actualBoundingBoxAscent??sample*.74;
  const desc=metrics.actualBoundingBoxDescent??sample*.16;
  const fontAsc=metrics.fontBoundingBoxAscent??sample*.969;
  const fontDesc=metrics.fontBoundingBoxDescent??sample*.241;
  // Keep the text block steady when alternating short and long names.
  // Reserve extra room for a deeper descender if the catalogue changes.
  const height=Math.max(width*.327,(asc+desc)*scale);
  const baseline=(sample+fontAsc-fontDesc)*scale*.5;
  return {size,height,x:before*scale,y:(height+(asc-desc)*scale)*.5-baseline};
}

export function fitName(node,width){
  const label=node.textContent;
  if(!label||width<=0)return;
  context??=document.createElement('canvas').getContext('2d');
  if(!context)return;
  context.font=weight+' '+sample+'px Inter, sans-serif';
  context.fontKerning='normal';
  const fit=opticalName(context.measureText(label),Array.from(label).length,width);
  const css=node.style;
  css.fontWeight=weight;
  css.fontSize=fit.size+'px';
  css.letterSpacing=tracking+'em';
  css.height=fit.height+'px';
  css.setProperty('--ink-x',fit.x+'px');
  css.setProperty('--ink-y',fit.y+'px');
}
