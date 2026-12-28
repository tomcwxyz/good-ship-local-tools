import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { buildImagePdf } from '../src/lib/image-pdf-build.js';
import { identifyRasterSignature } from '../src/lib/image-pdf-raster.js';
import { moveImage } from '../src/lib/images-to-pdf.js';

const red=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGP4ICIHQQxwFgBI+AbNjDFuKAAAAABJRU5ErkJggg==','base64');
const blue=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEElEQVR4nGNgdXsGRAwoFABF3gcnCr0ANwAAAABJRU5ErkJggg==','base64');
const files=[{name:'private-portrait.png',size:blue.length,data:blue,width:2,height:3},{name:'landscape.png',size:red.length,data:red,width:3,height:2}];
const rasterize=async file=>({bytes:file.data,mime:'image/png',width:file.width,height:file.height});
test('PDF output has ordered portrait/landscape pages and no source file metadata',async()=>{
  const bytes=await buildImagePdf(moveImage(files,0,1),{paper:'a4',orientation:'auto',marginMm:10,profile:'png'},rasterize);
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
  assert.equal(pdf.getPageCount(),2);
  assert.ok(pdf.getPage(0).getWidth()>pdf.getPage(0).getHeight());
  assert.ok(pdf.getPage(1).getWidth()<pdf.getPage(1).getHeight());
  assert.equal(pdf.getAuthor(),undefined);
  assert.equal(pdf.getTitle(),undefined);
  assert.equal(pdf.getCreator(),'Sets');
  assert.ok(!Buffer.from(bytes).includes(Buffer.from('private-portrait')));
});
test('failed raster aborts document instead of dropping its page',async()=>{
  await assert.rejects(buildImagePdf(files,{paper:'a4',orientation:'auto',profile:'png'},async file=>{
    if(file===files[1])throw new Error('Invalid image');
    return rasterize(file);
  }),/landscape.png: Invalid image/);
});
test('raster signature must be an allowed image, not renamed SVG',()=>{
  assert.equal(identifyRasterSignature(red),'image/png');
  assert.equal(identifyRasterSignature(new Uint8Array([0xff,0xd8,0xff])),'image/jpeg');
  assert.equal(identifyRasterSignature(Buffer.from('RIFF0000WEBP')),'image/webp');
  assert.throws(()=>identifyRasterSignature(Buffer.from('<svg></svg>')),/not a recognised/);
});
