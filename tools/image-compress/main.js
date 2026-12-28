import { chrome,header,assurance,dropzoneMulti,download,el,fmtBytes,baseName } from '../../src/shell.js';
import { COMPRESS_LIMITS,validateCompressionSelection,validateCompressionOptions } from '../../src/lib/image-compression.js';
import { compressImageFile } from '../../src/lib/browser-image-compression.js';
import { uniqueArchiveName } from '../../src/lib/archive.js';
import { imageOutputExtension } from '../../src/lib/image.js';
import { zipSync } from 'fflate';

const root=chrome('Image compressor');
let files=[],results=[],busy=false,previewUrls=[];
const status=el('p',{class:'gs-mono','aria-live':'polite',style:{minHeight:'1.2rem',overflowWrap:'anywhere'}});
const selected=el('p',{class:'gs-muted','aria-live':'polite'},'Choose one or more images to begin.');
const rows=el('div',{style:{display:'grid',gap:'.5rem'}});
const preview=el('div');
const select=(items,value,label)=>el('select',{'aria-label':label},...items.map(([id,name])=>el('option',{value:id,selected:id===value},name)));
const format=select([['keep','Keep source format'],['image/jpeg','JPG / JPEG'],['image/png','PNG'],['image/webp','WebP']],'keep','Output format');
const quality=select([['0.92','High quality'],['0.82','Balanced'],['0.65','Smaller file']],'0.82','Starting quality');
const maxEdge=el('input',{type:'number',min:0,max:16384,step:1,value:0,'aria-label':'Maximum long edge (pixels)'});
const target=el('input',{type:'number',min:0,max:40960,step:1,value:0,'aria-label':'Target size (KB)'});
const resize=el('input',{type:'checkbox'});
const controls=[format,quality,maxEdge,target,resize];
const compress=el('button',{class:'gs-btn gs-btn-primary',disabled:true,onclick:run},'Compress images');
const zip=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:saveZip},'Download smaller images (ZIP)');
const drop=dropzoneMulti('.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  '<div style="font-family:var(--fh);color:var(--text);font-size:1.1rem">Drop images here or choose files</div><div class="gs-mono gs-muted" style="font-size:.75rem">JPEG · PNG · WebP · up to 30 images</div>',
  incoming=>{
    if(busy)return;
    try{
      const bytes=validateCompressionSelection(incoming);
      files=incoming;resetResults();selected.textContent=`${files.length} image${files.length===1?'':'s'} · ${fmtBytes(bytes)}`;
      status.textContent='Choose the compression settings, then compress.';
    }catch(error){status.textContent='Selection not changed. '+error.message;}
    drop.querySelector('input').value='';
    updateControls();
  });
const labelled=(label,control,help)=>el('label',{style:{display:'grid',gap:'.28rem'}},
  el('span',{class:'gs-label'},label),control,help?el('span',{class:'gs-muted',style:{fontSize:'.75rem'}},help):null);
function releasePreview(){
  for(const url of previewUrls)URL.revokeObjectURL(url);
  previewUrls=[];preview.replaceChildren();
}
function resetResults(){results=[];rows.replaceChildren();releasePreview();zip.disabled=true;}
function updateControls(){
  compress.disabled=busy||!files.length;zip.disabled=busy||!results.some(r=>r.output&&r.output.reduction>0);
  for(const c of controls)c.disabled=busy;
  quality.disabled=busy||format.value==='image/png';
  resize.disabled=busy||!(target.valueAsNumber>0);
  drop.querySelector('input').disabled=busy;drop.setAttribute('aria-disabled',String(busy));
}
for(const c of controls)c.addEventListener('change',()=>{resetResults();status.textContent='Settings changed. Compress images again.';updateControls();});
for(const c of [maxEdge,target])c.addEventListener('input',()=>{resetResults();status.textContent='Settings changed. Compress images again.';updateControls();});
function settings(){
  const values={format:format.value,maxEdge:maxEdge.valueAsNumber,targetBytes:target.valueAsNumber*1024,quality:Number(quality.value),allowResize:resize.checked&&target.valueAsNumber>0};
  validateCompressionOptions({...values,mime:values.format==='keep'?'image/jpeg':values.format});
  return values;
}
function filename(file,mime){
  const extension=imageOutputExtension(mime.slice('image/'.length));
  return baseName(file.name)+'-compressed.'+extension;
}
async function saveZip(){
  if(busy)return;
  const smaller=results.filter(r=>r.output&&r.output.reduction>0);
  if(!smaller.length)return;
  busy=true;updateControls();
  try{
    const used=new Set(),archive=Object.create(null);
    for(const r of smaller)archive[uniqueArchiveName(r.name,used)]=new Uint8Array(await r.output.blob.arrayBuffer());
    download(zipSync(archive,{level:0}),'compressed-images.zip','application/zip');
  }catch(error){status.textContent='Could not create ZIP: '+error.message;}
  finally{busy=false;updateControls();}
}
function showPreview(record){
  releasePreview();
  const {file,output}=record;
  const before=URL.createObjectURL(file.slice(0,file.size,output.sourceMime));
  const after=URL.createObjectURL(output.blob);previewUrls=[before,after];
  const panel=(title,url,sub)=>el('div',{},el('h3',{style:{fontSize:'1rem',margin:'.25rem 0'}},title),
    el('img',{src:url,alt:title,style:{width:'100%',maxHeight:'320px',objectFit:'contain',background:'#fff',border:'1px solid var(--border)'}}),
    el('p',{class:'gs-mono gs-muted',style:{fontSize:'.75rem'}},sub));
  preview.append(el('div',{class:'gs-card',style:{marginTop:'1rem'}},
    el('div',{class:'gs-toolbar'},el('h2',{style:{fontSize:'1.15rem',flex:1,overflowWrap:'anywhere'}},file.name),
      el('button',{class:'gs-btn gs-btn-ghost',onclick:releasePreview},'Close preview')),
    el('div',{class:'gs-two-col'},
      panel('Original',before,`${output.sourceWidth} × ${output.sourceHeight} · ${fmtBytes(file.size)}`),
      panel('Compressed copy',after,`${output.width} × ${output.height} · ${fmtBytes(output.blob.size)}`)),
    el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'Review quality at full size by opening the downloaded copy.')));
}
function renderResult(record){
  const {file,output,error}=record;
  if(error){
    rows.append(el('div',{class:'gs-warn'},el('span',{style:{overflowWrap:'anywhere'}},`${file.name} · Not compressed: ${error}`)));
    return;
  }
  const smaller=output.reduction>0;
  const reduction=smaller?`${output.reduction.toFixed(1)}% smaller`:output.reduction===0?'Same size':`${Math.abs(output.reduction).toFixed(1)}% larger`;
  const targetLabel=output.targetMet===null?'':output.targetMet?' · Target met':' · Target not reached';
  rows.append(el('div',{class:'gs-card',style:{padding:'.8rem'}},
    el('strong',{style:{overflowWrap:'anywhere'}},file.name),
    el('p',{class:'gs-mono',style:{margin:'.25rem 0',fontSize:'.82rem',color:smaller?'var(--green-dk)':'var(--gold)'}},
      `${fmtBytes(file.size)} → ${fmtBytes(output.blob.size)} · ${reduction}${targetLabel}`),
    el('p',{class:'gs-muted',style:{fontSize:'.76rem',margin:'.25rem 0'}},
      `${output.sourceWidth} × ${output.sourceHeight} → ${output.width} × ${output.height} pixels · ${output.mime.slice(6).toUpperCase()}`+
      (smaller?'':' · Original is already as small or smaller; excluded from ZIP.')),
    el('div',{class:'gs-toolbar'},
      el('button',{class:'gs-btn gs-btn-ghost',onclick:()=>showPreview(record)},'Preview'),
      el('button',{class:'gs-btn gs-btn-ghost',onclick:()=>download(output.blob,record.name,output.mime)},smaller?'Download compressed image':'Download re-encoded copy'))));
}
async function run(){
  if(busy||!files.length)return;
  let options;
  try{options=settings();}catch(error){status.textContent=error.message;return;}
  resetResults();busy=true;updateControls();
  let total=0;
  try{
    for(let i=0;i<files.length;i++){
      const file=files[i];status.textContent=`Compressing ${i+1} of ${files.length} · ${file.name}`;
      let record;
      try{
        if(total>=COMPRESS_LIMITS.totalOutputBytes)throw new Error('100 MB combined output limit reached; try fewer images.');
        const output=await compressImageFile(file,options);
        if(total+output.blob.size>COMPRESS_LIMITS.totalOutputBytes)throw new Error('Combined output would exceed 100 MB; try fewer images.');
        total+=output.blob.size;record={file,output,name:filename(file,output.mime)};
      }catch(error){record={file,error:error.message};}
      results.push(record);renderResult(record);
      // Let progress text render before the next image starts.
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    const smaller=results.filter(r=>r.output&&r.output.reduction>0);
    const saved=smaller.reduce((sum,r)=>sum+r.file.size-r.output.blob.size,0);
    const failed=results.filter(r=>r.error).length;
    const missed=results.filter(r=>r.output?.targetMet===false).length;
    status.textContent=`Finished · ${smaller.length} smaller · ${results.length-smaller.length-failed} not smaller · ${failed} failed · ${fmtBytes(saved)} saved`+(options.targetBytes?` · ${missed} encoded images missed the target`:'');
  }finally{busy=false;updateControls();}
}
window.addEventListener('pagehide',releasePreview);
root.append(header('tool · images','Image compressor','Reduce the size of JPEG, PNG and WebP images without uploading them. Compare the original and compressed copy, then download the smaller files.'),
  assurance(),el('div',{style:{margin:'1rem 0'}},drop),selected,
  el('div',{class:'gs-card',style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:'.8rem'}},
    labelled('Output format',format,'JPEG replaces transparency with white.'),
    labelled('Starting quality',quality,'JPEG/WebP quality hint; PNG ignores this.'),
    labelled('Maximum long edge',maxEdge,'Pixels · 0 keeps source dimensions.'),
    labelled('Target size',target,'KB per image (1 KB = 1024 bytes) · 0 for no target.'),
    el('label',{style:{display:'flex',gap:'.4rem',alignItems:'start'}},resize,'Allow further resizing if needed to reach target')),
  el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'The target is best effort. Lower quality and smaller dimensions may reduce detail; PNG may not shrink without resizing or changing format. Animated images become still images. Output is re-encoded and may remove metadata or change colour rendering.'),
  el('div',{class:'gs-toolbar',style:{margin:'1rem 0'}},compress,zip),status,rows,preview,
  el('p',{class:'gs-muted',style:{fontSize:'.76rem'}},'Limits: 30 images, 25 MB per file, 120 MB combined input, 50 MP decoded source, 16 MP output and 100 MB combined output.'));
updateControls();
