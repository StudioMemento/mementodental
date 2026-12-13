import {caseFile,editionFile} from './finishes.js';

// Nothing in this queue is needed to show the chair. In the still renderer
// we anticipate the next photograph, then the case for the current edition.
// The turntable atlas is opened only by the profile itself.
export function artworkFor(item,edition,chapter,raster){
  const paths=[];
  if(chapter===-1){
    if(raster)paths.push(editionFile(item.sections[0].still,edition));
    return paths;
  }
  if(raster){
    paths.push(editionFile(item.sections[chapter].still,edition));
    if(chapter<2)paths.push(editionFile(item.sections[chapter+1].still,edition));
  }
  if(chapter>=1)paths.push(caseFile(item,edition));
  return paths;
}
function cacheImage(path){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.decoding='async';image.fetchPriority='low';
    image.onload=()=>resolve(image);image.onerror=reject;image.src=path;
  });
}
export function createPreloader(items,compact,saveData,load=cacheImage){
  const limit=compact?1:2;
  const recent=new Map(),active=new Set();
  let todo=[];
  function pump(){
    while(active.size<limit&&todo.length){
      const path=todo.shift();
      if(recent.has(path)||active.has(path))continue;
      active.add(path);
      load(path).then(img=>{
        recent.set(path,img);
        if(recent.size>(compact?3:6))recent.delete(recent.keys().next().value);
      },()=>{}).finally(()=>{active.delete(path);pump();});
    }
  }
  function anticipate(index,edition,chapter,raster){
    if(saveData)return;
    // Replace stale predictions on fast swipes. Keep in-flight work bounded.
    todo=artworkFor(items[index],edition,chapter,raster);pump();
  }
  return {anticipate};
}
