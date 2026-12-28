import { IMAGE_PDF_PROFILES, imagePdfRasterSize } from './images-to-pdf.js';

import { identifyRasterSignature } from './raster-signature.js';
export { identifyRasterSignature } from './raster-signature.js';

export async function rasterizeForPdf(file, profileName) {
  const mime = identifyRasterSignature(new Uint8Array(await file.slice(0,12).arrayBuffer()));
  const url = URL.createObjectURL(file.slice(0,file.size,mime));
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    await new Promise((resolve,reject)=>{
      image.onload=resolve; image.onerror=()=>reject(new Error('The image could not be decoded.'));
      image.src=url;
    });
    const profile = IMAGE_PDF_PROFILES[profileName];
    const {width,height} = imagePdfRasterSize(image.naturalWidth,image.naturalHeight,profileName);
    canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:false});
    if (!ctx) throw new Error('This device cannot allocate an image canvas.');
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,width,height);
    ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,0,0,width,height);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(blob=>{
      if (!blob || blob.type !== profile.mime) reject(new Error('This browser could not encode the requested image type.')); else resolve(blob);
    },profile.mime,profile.quality));
    return {bytes:new Uint8Array(await blob.arrayBuffer()),mime:profile.mime,width,height};
  } finally {
    canvas.width=1;canvas.height=1;
    image.onload=null;image.onerror=null;image.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

