import {build} from 'esbuild';
import {rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('site',{recursive:true});
await rm('site/js',{recursive:true,force:true});
const {metafile:{outputs}}=await build({
  entryPoints:['src/main.js','src/studio-worker.js','src/relief-worker.js'],bundle:true,format:'esm',splitting:true,
  outdir:'site/js',entryNames:'[name]-[hash]',chunkNames:'[name]-[hash]',metafile:true,
  minify:true,target:'es2022',legalComments:'inline',logLevel:'info'
});
const entry=Object.keys(outputs).find(file=>outputs[file].entryPoint==='src/main.js');
const worker=Object.keys(outputs).find(file=>outputs[file].entryPoint==='src/studio-worker.js');
const relief=Object.keys(outputs).find(file=>outputs[file].entryPoint==='src/relief-worker.js');
const src=path=>path.replace(/^site\//,'');
const deps=new Set();
function visit(path){
  for(const imp of outputs[path].imports){
    if(imp.kind!=='import-statement'||deps.has(imp.path))continue;
    deps.add(imp.path);visit(imp.path);
  }
}
visit(entry);
const hints=[entry,...deps].map(path=>'<link rel="modulepreload" href="'+src(path)+'">').join('\n  ');
const css=await readFile('src/showroom.css','utf8');
const cssId=createHash('sha256').update(css).digest('hex').slice(0,12);
const html=(await readFile('src/index.html','utf8'))
  .replace('id="stage"','id="stage" data-relief="'+src(relief)+'"')
  .replace('id="backdrop"','id="backdrop" data-worker="'+src(worker)+'"')
  .replace('<link rel="stylesheet"',hints+'\n  <link rel="stylesheet"')
  .replace('href="showroom.css"','href="showroom.css?v='+cssId+'"')
  .replace('src="js/main.js"','src="'+src(entry)+'"');
await writeFile('site/index.html',html);
await writeFile('site/showroom.css',css);

