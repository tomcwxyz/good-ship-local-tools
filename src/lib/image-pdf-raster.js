import { IMAGE_PDF_PROFILES, imagePdfRasterSize } from './images-to-pdf.js';

export function identifyRasterSignature(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP') return 'image/webp';
  throw new Error('This file is not a recognised JPEG, PNG or WebP image.');
}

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
