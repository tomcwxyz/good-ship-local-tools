export const PDF_COMPARE_LIMITS=Object.freeze({fileBytes:60*1024*1024,maxEdge:1700,maxPixels:2_500_000,scanPairs:25});
export function compareGeometry(original,revised,{scale=1.5,maxEdge=PDF_COMPARE_LIMITS.maxEdge,maxPixels=PDF_COMPARE_LIMITS.maxPixels}={}){
  if(![original.width,original.height,revised.width,revised.height,scale,maxEdge,maxPixels].every(v=>Number.isFinite(v)&&v>0))throw new Error('Invalid page dimensions.');
  const w=Math.max(original.width,revised.width),h=Math.max(original.height,revised.height);
  let sharedScale=Math.min(scale,maxEdge/w,maxEdge/h,Math.sqrt(maxPixels/(w*h)));
  let width=Math.max(1,Math.ceil(w*sharedScale)),height=Math.max(1,Math.ceil(h*sharedScale));
  // Round up rather than crop the right or bottom edge of the rendered page.
  for(let attempt=0;attempt<3&&(width>maxEdge||height>maxEdge||width*height>maxPixels);attempt++){
    sharedScale*=Math.min(maxEdge/width,maxEdge/height,Math.sqrt(maxPixels/(width*height)))*.999;
    width=Math.max(1,Math.ceil(w*sharedScale));height=Math.max(1,Math.ceil(h*sharedScale));
  }
  if(!Number.isFinite(width)||!Number.isFinite(height)||width>maxEdge||height>maxEdge||width*height>maxPixels)throw new Error('Page geometry exceeds rendering limits.');
  return {width,height,scale:sharedScale,
    sizeChanged:Math.abs(original.width-revised.width)>.5||Math.abs(original.height-revised.height)>.5};
}
export function comparePixels(original,revised,width,height,{threshold=24,makeOverlay=true}={}){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>PDF_COMPARE_LIMITS.maxPixels ||
    original.length!==width*height*4||revised.length!==original.length)throw new Error('Invalid pixel buffer dimensions.');
  if(!Number.isInteger(threshold)||threshold<0||threshold>100)throw new Error('Pixel threshold must be between 0 and 100.');
  const overlay=makeOverlay?new Uint8ClampedArray(original.length):null;
  let changed=0,minX=width,minY=height,maxX=-1,maxY=-1;
  for(let i=0;i<original.length;i+=4){
    // Canvases have white, opaque backgrounds. Compare RGB rather than
    // counting invisible alpha differences.
    const d=Math.max(Math.abs(original[i]-revised[i]),Math.abs(original[i+1]-revised[i+1]),Math.abs(original[i+2]-revised[i+2]));
    const isChanged=d>threshold;
    if(isChanged){
      changed++;
      if(makeOverlay){const pixel=i/4,x=pixel%width,y=Math.floor(pixel/width);minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
    }
    if(overlay){
      if(isChanged){overlay[i]=173;overlay[i+1]=0;overlay[i+2]=91;}
      else{
        const grey=Math.round((original[i]+original[i+1]+original[i+2])/3);
        const pale=Math.round(195+grey*60/255);
        overlay[i]=overlay[i+1]=overlay[i+2]=pale;
      }
      overlay[i+3]=255;
    }
  }
  return {changed,total:width*height,percent:changed/(width*height)*100,overlay,
    bounds:maxX>=0?{x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1}:null};
}
export function planPagePairs(originalTotal,revisedTotal,originalStart=1,revisedStart=1,limit=PDF_COMPARE_LIMITS.scanPairs){
  if(![originalTotal,revisedTotal,originalStart,revisedStart,limit].every(Number.isSafeInteger)||
    originalStart<1||revisedStart<1||originalStart>originalTotal||revisedStart>revisedTotal||limit<1||limit>PDF_COMPARE_LIMITS.scanPairs)throw new Error('Choose valid starting page numbers.');
  const a=originalTotal-originalStart+1,b=revisedTotal-revisedStart+1,available=Math.min(a,b);
  const count=Math.min(available,limit);
  return {pairs:Array.from({length:count},(_,i)=>({original:originalStart+i,revised:revisedStart+i})),
    pairedRemaining:available-count,unmatchedOriginal:Math.max(0,a-b),unmatchedRevised:Math.max(0,b-a)};
}
export function formatPixelPercent(value){
  if(value===0)return '0%';
  if(value<.01)return '<0.01%';
  return value.toFixed(2)+'%';
}
