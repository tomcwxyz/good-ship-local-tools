import { PDFDocument } from 'pdf-lib';
import { IMAGE_PDF_LIMITS, imagePdfLayout, validateImageSelection } from './images-to-pdf.js';

export async function buildImagePdf(files, options, rasterize, onProgress = () => {}) {
  validateImageSelection(files);
  const pdf = await PDFDocument.create({ updateMetadata:false });
  pdf.setCreator('Sets');
  pdf.setProducer('Sets');
  let totalBytes = 0;
  let totalPixels = 0;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress(i + 1, files.length, file.name);
    try {
      const raster = await rasterize(file, options.profile);
      totalBytes += raster.bytes.byteLength;
      totalPixels += raster.width * raster.height;
      if (totalBytes > IMAGE_PDF_LIMITS.outputBytes) throw new Error('Encoded image data exceeds 80 MB. Try a smaller quality preset or fewer images.');
      if (totalPixels > 45_000_000) throw new Error('Combined decoded output exceeds 45 megapixels. Try a smaller quality preset or fewer images.');
      const image = raster.mime === 'image/png' ? await pdf.embedPng(raster.bytes) :
        raster.mime === 'image/jpeg' ? await pdf.embedJpg(raster.bytes) : null;
      if (!image) throw new Error('Unsupported raster output.');
      const { pageWidth, pageHeight, x, y, width, height } = imagePdfLayout(image.width, image.height, options);
      const page = pdf.addPage([pageWidth, pageHeight]);
      page.drawImage(image, {x,y,width,height});
    } catch (error) {
      throw new Error(`${file.name}: ${error.message}`);
    }
  }
  const bytes = await pdf.save();
  if (bytes.byteLength > IMAGE_PDF_LIMITS.outputBytes) throw new Error('PDF exceeds 80 MB. Try fewer images or a smaller quality preset.');
  return bytes;
}
