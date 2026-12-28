import { batchImageSize } from './image.js';

export const COMPRESS_LIMITS=Object.freeze({
  files:30,fileBytes:25*1024*1024,inputBytes:120*1024*1024,
  perOutputBytes:40*1024*1024,totalOutputBytes:100*1024*1024,
  sourcePixels:50_000_000,outputPixels:16_000_000,
});
const FORMATS=['image/jpeg','image/png','image/webp'];
export function validateCompressionSelection(files){
  if(!files.length)throw new Error('Choose at least one image.');
  if(files.length>COMPRESS_LIMITS.files)throw new Error('Choose up to 30 images at once.');
  let bytes=0;
  for(const file of files){
    if(!/\.(?:jpe?g|png|webp)$/i.test(file.name))throw new Error(file.name+': choose JPEG, PNG or WebP.');
    if(!file.size||file.size>COMPRESS_LIMITS.fileBytes)throw new Error(file.name+': images must be non-empty and no larger than 25 MB.');
    bytes+=file.size;
  }
  if(bytes>COMPRESS_LIMITS.inputBytes)throw new Error('Combined input exceeds 120 MB.');
  return bytes;
}
export function chooseCompressionMime(original,requested='keep'){
  const mime=requested==='keep'?original:requested;
  if(!FORMATS.includes(mime))throw new Error('Choose JPEG, PNG or WebP output.');
  return mime;
}
export function validateCompressionOptions(options){
  const {mime,maxEdge,quality,targetBytes,allowResize}=options;
  if(!FORMATS.includes(mime))throw new Error('Unsupported output type.');
  if(!Number.isInteger(maxEdge)||maxEdge<0||maxEdge>16384)throw new Error('Maximum long edge must be between 0 and 16,384 pixels.');
  if(!Number.isFinite(quality)||quality<.4||quality>.98)throw new Error('Choose a starting quality between 40% and 98%.');
  if(!Number.isSafeInteger(targetBytes)||targetBytes<0||targetBytes>COMPRESS_LIMITS.perOutputBytes)throw new Error('Target size must be between 0 and 40,960 KB.');
  return {mime,maxEdge,quality,targetBytes,allowResize:!!allowResize};
}
function qualityTrials(mime,quality,target){
  if(mime==='image/png')return [undefined];
  if(!target)return [quality];
  return [...new Set([quality,.78,.62,.48,.4].filter(q=>q<=quality))].sort((a,b)=>b-a);
}
export function reductionPercent(sourceBytes,outputBytes){
  if(!Number.isFinite(sourceBytes)||sourceBytes<=0)throw new Error('Original file size must be positive.');
  return (1-outputBytes/sourceBytes)*100;
}
// Try higher quality at the requested dimensions first. Do not assume a
// particular quality setting gives a predictable number of bytes.
export async function compressWithTarget(source,options,encode){
  const {mime,maxEdge,quality,targetBytes,allowResize}=validateCompressionOptions(options);
  const {width,height,originalBytes}=source;
  if(![width,height,originalBytes].every(n=>Number.isFinite(n)&&n>0)||
    width*height>COMPRESS_LIMITS.sourcePixels||Math.max(width,height)>16384)throw new Error('Image dimensions exceed the 50 megapixel / 16,384 px source limit.');
  const initial=batchImageSize(width,height,{maxEdge,maxPixels:COMPRESS_LIMITS.outputPixels});
  const q=qualityTrials(mime,quality,targetBytes);
  let best=null,attempts=0;
  const edge=Math.max(initial.width,initial.height);
  const candidates=[edge];
  if(targetBytes&&allowResize){
    for(let i=1;i<=4;i++){
      const smaller=Math.max(128,Math.floor(edge*Math.pow(.72,i)));
      if(smaller>=candidates.at(-1))break;
      candidates.push(smaller);
    }
  }
  for(const limit of candidates){
    const dimensions=batchImageSize(width,height,{maxEdge:limit,maxPixels:COMPRESS_LIMITS.outputPixels});
    for(const hint of q){
      const blob=await encode(dimensions.width,dimensions.height,mime,hint);
      attempts++;
      if(!blob||blob.type!==mime||!Number.isFinite(blob.size)||blob.size<=0)throw new Error('Browser did not encode the requested image format.');
      const candidate={blob,width:dimensions.width,height:dimensions.height,quality:hint,mime,attempts};
      if(!best||blob.size<best.blob.size)best=candidate;
      if(!targetBytes||blob.size<=targetBytes)return {...candidate,targetMet:targetBytes?true:null,reduction:reductionPercent(originalBytes,blob.size)};
    }
  }
  if(!best)throw new Error('No encoded image was produced.');
  return {...best,attempts,targetMet:false,reduction:reductionPercent(originalBytes,best.blob.size)};
}
