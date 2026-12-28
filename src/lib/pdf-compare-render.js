import { compareGeometry, comparePixels, PDF_COMPARE_LIMITS } from './pdf-compare.js';
import * as pdfjsLib from 'pdfjs-dist';
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&inline';

// Each document owns its own worker. Replacing one side must not destroy the
// other side's document, and the browser never resolves a remote PDF URL.
export async function openComparisonDocument(file){
  if(!file||file.size<=0||file.size>PDF_COMPARE_LIMITS.fileBytes)throw new Error('Choose a non-empty PDF up to 60 MB.');
  const port=new PdfWorker();
  let worker=null,task=null;
  async function close(){
    try{await task?.destroy();}catch{/* Release the worker even if the task fails. */}
    try{worker?.destroy();}catch{/* The loading task may already have disposed it. */}finally{port.terminate();}
  }
  try{
    worker=typeof pdfjsLib.PDFWorker.create==='function'?pdfjsLib.PDFWorker.create({port}):new pdfjsLib.PDFWorker({port});
    task=pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),worker,
      isEvalSupported:false,enableScripting:false,useWorkerFetch:false,stopAtErrors:true});
    const doc=await task.promise;
    return {doc,close,name:file.name};
  }catch(error){await close();throw error;}
}
function canvasFor(width,height){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  return canvas;
}
async function renderPage(page,geometry){
  const canvas=canvasFor(geometry.width,geometry.height);
  const context=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  if(!context)throw new Error('Browser could not allocate a comparison canvas.');
  context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
  const viewport=page.getViewport({scale:geometry.scale});
  // Draw both pages at the same physical scale and top-left origin.
  await page.render({canvasContext:context,viewport,background:'#fff'}).promise;
  return {canvas,pixels:context.getImageData(0,0,canvas.width,canvas.height).data};
}
function releaseCanvas(canvas){if(canvas){canvas.width=1;canvas.height=1;}}
export async function renderComparison(originalDoc,revisedDoc,originalNumber,revisedNumber,{threshold=24,showImages=true}={}){
  let a,b,left,right,overlay;
  try{
    a=await originalDoc.getPage(originalNumber);
    b=await revisedDoc.getPage(revisedNumber);
    const av=a.getViewport({scale:1}),bv=b.getViewport({scale:1});
    const geometry=compareGeometry(av,bv);
    left=await renderPage(a,geometry);
    right=await renderPage(b,geometry);
    const diff=comparePixels(left.pixels,right.pixels,geometry.width,geometry.height,{threshold,makeOverlay:showImages});
    if(showImages){
      overlay=canvasFor(geometry.width,geometry.height);
      const ctx=overlay.getContext('2d');
      if(!ctx)throw new Error('Browser could not allocate a highlight canvas.');
      ctx.putImageData(new ImageData(diff.overlay,geometry.width,geometry.height),0,0);
    }
    const result={original:originalNumber,revised:revisedNumber,changed:diff.changed,total:diff.total,percent:diff.percent,
      sizeChanged:geometry.sizeChanged,originalSize:[av.width,av.height],revisedSize:[bv.width,bv.height],
      width:geometry.width,height:geometry.height,threshold,
      canvases:showImages?[left.canvas,right.canvas,overlay]:null};
    // Retain only canvases for the displayed pair; do not store pixel buffers.
    if(showImages){left=null;right=null;overlay=null;}
    return result;
  }finally{
    releaseCanvas(left?.canvas);releaseCanvas(right?.canvas);releaseCanvas(overlay);
    a?.cleanup?.();b?.cleanup?.();
  }
}
