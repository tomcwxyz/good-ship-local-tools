import { identifyRasterSignature } from './raster-signature.js';
import { chooseCompressionMime, compressWithTarget, COMPRESS_LIMITS } from './image-compression.js';

// One decoded image and one reusable canvas per file. Quality retries at the
// same dimensions do not redraw the canvas; resources are released after use.
export async function compressImageFile(file,settings){
  const sourceMime=identifyRasterSignature(new Uint8Array(await file.slice(0,12).arrayBuffer()));
  const mime=chooseCompressionMime(sourceMime,settings.format);
  const url=URL.createObjectURL(file.slice(0,file.size,sourceMime));
  const image=new Image();
  const canvas=document.createElement('canvas');
  let lastWidth=0,lastHeight=0;
  try{
    await new Promise((resolve,reject)=>{
      image.onload=resolve;image.onerror=()=>reject(new Error('Image could not be decoded.'));
      image.src=url;
    });
    const source={width:image.naturalWidth,height:image.naturalHeight,originalBytes:file.size};
    const result=await compressWithTarget(source,{...settings,mime},async(width,height,type,quality)=>{
      if(lastWidth!==width||lastHeight!==height){
        canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d',{alpha:type!=='image/jpeg'});
        if(!ctx)throw new Error('This device could not allocate a canvas.');
        if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}
        else ctx.clearRect(0,0,width,height);
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(image,0,0,width,height);
        lastWidth=width;lastHeight=height;
      }
      return new Promise((resolve,reject)=>canvas.toBlob(
        blob=>blob&&blob.type===type?resolve(blob):reject(new Error('This browser cannot encode the selected format.')),
        type,quality));
    });
    if(result.blob.size>COMPRESS_LIMITS.perOutputBytes)throw new Error('Output exceeds 40 MB. Choose a smaller edge or a more compact format.');
    return {...result,sourceMime,sourceWidth:source.width,sourceHeight:source.height};
  }finally{
    canvas.width=1;canvas.height=1;
    image.onload=null;image.onerror=null;image.removeAttribute('src');URL.revokeObjectURL(url);
  }
}
