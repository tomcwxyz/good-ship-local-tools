import { fitRect, pageSize } from './pdfworkbench.js';
import { batchImageSize } from './image.js';

export const IMAGE_PDF_LIMITS = Object.freeze({
  files: 40, fileBytes: 25 * 1024 * 1024, inputBytes: 120 * 1024 * 1024,
  outputBytes: 80 * 1024 * 1024, sourcePixels: 50_000_000,
});
export const IMAGE_PDF_PROFILES = Object.freeze({
  small: { label: 'Smaller file (JPEG)', edge: 1400, mime: 'image/jpeg', quality: 0.72 },
  balanced: { label: 'Balanced (JPEG)', edge: 2400, mime: 'image/jpeg', quality: 0.85 },
  detail: { label: 'High detail (JPEG)', edge: 4000, mime: 'image/jpeg', quality: 0.94 },
  png: { label: 'Sharp text / graphics (PNG)', edge: 4000, mime: 'image/png', quality: undefined },
});

export function validateImageSelection(files) {
  if (!files.length) throw new Error('Choose at least one image.');
  if (files.length > IMAGE_PDF_LIMITS.files) throw new Error('Choose no more than 40 images at once.');
  let bytes = 0;
  for (const file of files) {
    if (!/\.(?:jpe?g|png|webp)$/i.test(file.name)) throw new Error(`${file.name}: choose JPEG, PNG or WebP images.`);
    if (!file.size || file.size > IMAGE_PDF_LIMITS.fileBytes) throw new Error(`${file.name}: images must be non-empty and at most 25 MB each.`);
    bytes += file.size;
  }
  if (bytes > IMAGE_PDF_LIMITS.inputBytes) throw new Error('Combined image size exceeds 120 MB.');
  return bytes;
}

export function moveImage(items, from, to) {
  if (![from, to].every(i => Number.isInteger(i) && i >= 0 && i < items.length)) return [...items];
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}

export function imagePdfLayout(width, height, { paper = 'a4', orientation = 'auto', marginMm = 10 } = {}) {
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw new Error('Image dimensions must be positive.');
  if (!['a4', 'letter'].includes(paper) || !['auto', 'portrait', 'landscape'].includes(orientation)) throw new Error('Choose a supported page size and orientation.');
  const margin = Number(marginMm) * 72 / 25.4;
  if (!Number.isFinite(margin) || margin < 0 || marginMm > 30) throw new Error('Margins must be between 0 and 30 mm.');
  const direction = orientation === 'auto' ? (width > height ? 'landscape' : 'portrait') : orientation;
  const [pageWidth, pageHeight] = pageSize(paper, direction);
  return { pageWidth, pageHeight, ...fitRect(width, height, pageWidth, pageHeight, margin) };
}

export function imagePdfRasterSize(width, height, profile = 'balanced') {
  if (!Object.hasOwn(IMAGE_PDF_PROFILES, profile)) throw new Error('Choose a supported image quality.');
  if (![width, height].every(n => Number.isFinite(n) && n > 0) || width * height > IMAGE_PDF_LIMITS.sourcePixels || Math.max(width, height) > 16384) {
    throw new Error('Image exceeds the 50 megapixel / 16,384 px source limit.');
  }
  return batchImageSize(width, height, { maxEdge: IMAGE_PDF_PROFILES[profile].edge, maxPixels: 16_000_000 });
}
