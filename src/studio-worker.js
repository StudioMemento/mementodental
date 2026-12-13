import {studioPixels} from './studio.js';

self.onmessage=({data})=>{
  const pixels=studioPixels(data);
  self.postMessage(pixels,[pixels.buffer]);
};
