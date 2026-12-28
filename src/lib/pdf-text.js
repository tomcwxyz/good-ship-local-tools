export const MAX_PAGES = 250;
export const MAX_TEXT_CHARS = 5_000_000;

// PDF text items are in the document's extraction order, not necessarily
// visual reading order. Respect explicit line endings and baseline changes.
export function textFromItems(items) {
  const lines = [];
  let line = '', lastY = null;
  const flush = () => {
    if (line.trim()) lines.push(line.trim());
    line = '';
  };
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const y = item.transform?.[5] ?? null;
    if (lastY != null && y != null && Math.abs(lastY - y) > 4) flush();
    if (item.str) line += (line && !/\s$/.test(line) && !/^\s/.test(item.str) ? ' ' : '') + item.str;
    if (item.hasEOL) flush();
    lastY = y;
  }
  flush();
  return lines.join('\n');
}
export async function extractTextPages(doc, first, last, onProgress = () => {}) {
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > doc.numPages) {
    throw new Error('Choose a valid first and last page.');
  }
  if (last - first + 1 > MAX_PAGES) throw new Error('Choose at most ' + MAX_PAGES + ' pages at a time.');
  const pages = [];
  let chars = 0;
  for (let n = first; n <= last; n++) {
    const page = await doc.getPage(n);
    try {
      const text = textFromItems((await page.getTextContent()).items);
      chars += text.length;
      if (chars > MAX_TEXT_CHARS) throw new Error('Extracted text is over 5 million characters. Choose a smaller page range.');
      pages.push({ number:n, text });
      onProgress(n, last);
    } finally {
      page.cleanup?.();
    }
  }
  return pages;
}
export function formatPages(pages, includePageNumbers = true) {
  return pages.map(({number,text}) => includePageNumbers ? '--- Page ' + number + ' ---\n' + text : text).join('\n\n');
}
