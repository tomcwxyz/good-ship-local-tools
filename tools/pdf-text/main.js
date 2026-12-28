import { chrome, header, assurance, el, download, copyText, baseName } from '../../src/shell.js';
import { extractTextPages, formatPages, MAX_PAGES } from '../../src/lib/pdf-text.js';
import * as pdfjsLib from 'pdfjs-dist';
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&inline';

const root = chrome('extract text from pdf');
root.append(header('tool · documents','Extract text from PDF',
  'Extract selectable text from a PDF, choose a page range and copy or download a plain-text file.'),
  assurance(),
  el('p', { class:'gs-warn' }, 'This reads embedded text, which can include hidden content or imperfect reading order. It does not perform OCR or redact information.'));

const fileInput = el('input', { type:'file', accept:'.pdf,application/pdf', class:'gs-visually-hidden', 'aria-label':'Choose PDF' });
const choose = el('button', { type:'button', class:'gs-btn gs-btn-ghost', onclick:() => fileInput.click() }, 'Choose PDF');
const first = el('input', { type:'number', value:1, min:1, step:1, disabled:true, 'aria-label':'First page', style:{ width:'7rem' } });
const last = el('input', { type:'number', value:1, min:1, step:1, disabled:true, 'aria-label':'Last page', style:{ width:'7rem' } });
const numbers = el('input', { type:'checkbox', checked:true });
const status = el('p', { class:'gs-mono gs-muted', 'aria-live':'polite' }, 'Choose a PDF up to 60 MB.');
const output = el('textarea', { rows:16, readOnly:true, spellcheck:false, 'aria-label':'Extracted text', placeholder:'Extracted text will appear here…' });
const copy = el('button', { type:'button', class:'gs-btn gs-btn-ghost', disabled:true, onclick:async () => {
  copy.textContent = await copyText(output.value) ? 'Copied' : 'Copy unavailable';
  setTimeout(() => { copy.textContent = 'Copy text'; }, 1000);
} }, 'Copy text');
const save = el('button', { type:'button', class:'gs-btn gs-btn-primary', disabled:true, onclick:() => {
  download(output.value, baseName(filename) + '-text.txt', 'text/plain;charset=utf-8');
} }, 'Download TXT');
const extract = el('button', { type:'button', class:'gs-btn gs-btn-primary', disabled:true, onclick:run }, 'Extract text');

let doc = null, task = null, worker = null, filename = '', pages = [], busy = false;
function controls() {
  choose.disabled = busy;
  first.disabled = last.disabled = extract.disabled = busy || !doc;
  const hasText = pages.some(page => page.text.trim());
  copy.disabled = save.disabled = busy || !hasText;
}
function resetOutput() {
  pages = [];
  output.value = '';
  controls();
}
function updateOutput() {
  output.value = pages.some(page => page.text.trim()) ? formatPages(pages, numbers.checked) : '';
  controls();
}
async function closeDocument() {
  doc = null;
  if (task) {
    try { await task.destroy(); } catch { /* the worker is also terminated below */ }
    task = null;
  }
  worker?.terminate();
  worker = null;
}
async function openFile(file) {
  if (!file || busy) return;
  busy = true;
  resetOutput();
  status.textContent = 'Opening PDF locally…';
  try {
    await closeDocument();
    if (file.size > 60 * 1024 * 1024) throw new Error('Choose a PDF smaller than 60 MB.');
    worker = new PdfWorker();
    pdfjsLib.GlobalWorkerOptions.workerPort = worker;
    task = pdfjsLib.getDocument({
      data:new Uint8Array(await file.arrayBuffer()),
      isEvalSupported:false, enableScripting:false,
      disableFontFace:true, useSystemFonts:false
    });
    doc = await task.promise;
    filename = file.name;
    first.max = last.max = doc.numPages;
    first.value = 1;
    last.value = Math.min(doc.numPages, MAX_PAGES);
    status.textContent = file.name + ' · ' + doc.numPages + ' page(s) · choose up to ' + MAX_PAGES + ' per extraction.';
  } catch (err) {
    await closeDocument();
    status.textContent = 'Could not open PDF: ' + err.message;
  } finally {
    busy = false;
    controls();
  }
}
async function run() {
  if (!doc || busy) return;
  busy = true;
  resetOutput();
  try {
    pages = await extractTextPages(doc, first.valueAsNumber, last.valueAsNumber, (n,end) => {
      status.textContent = 'Reading page ' + n + ' of ' + end + '…';
    });
    const empty = pages.filter(page => !page.text.trim()).map(page => page.number);
    const present = pages.length - empty.length;
    status.textContent = present
      ? 'Text extracted from ' + present + ' of ' + pages.length + ' pages.' + (empty.length ? ' No extractable text on pages: ' + empty.join(', ') + '.' : '')
      : 'No extractable text on the selected pages. They may be scanned or blank; OCR is not included.';
    updateOutput();
  } catch (err) {
    resetOutput();
    status.textContent = 'Could not extract text: ' + err.message;
  } finally {
    busy = false;
    controls();
  }
}
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  openFile(file);
});
numbers.addEventListener('change', updateOutput);
[first,last].forEach(control => control.addEventListener('input', () => {
  resetOutput();
  status.textContent = 'Page range changed. Extract text to update the result.';
}));
root.append(
  el('div', { class:'gs-toolbar', style:{ margin:'1rem 0' } }, fileInput, choose,
    el('label', {}, 'First page ', first),
    el('label', {}, 'Last page ', last),
    extract),
  status,
  el('label', { style:{display:'flex', alignItems:'center', gap:'.5rem', marginBottom:'.75rem'} }, numbers, 'Include page numbers'),
  output,
  el('div', { class:'gs-toolbar', style:{ marginTop:'.7rem' } }, copy, save)
);
