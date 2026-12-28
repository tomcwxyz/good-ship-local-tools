import { chrome, header, el, download, copyText, assurance } from '../../src/shell.js';
import { decodeTextBuffer } from '../../src/lib/text.js';
import { csvTable } from '../../src/lib/data-convert.js';
import Papa from 'papaparse';
import { load as loadYaml, dump as dumpYaml } from 'js-yaml';

const root = chrome('data converter');
root.append(header('tool · data', 'Data converter',
  'Convert JSON, CSV and YAML, or choose the same format to validate and tidy it. Paste data or choose a file.'),
  assurance());

function sel(opts) {
  const s = el('select');
  for (const o of opts) s.append(el('option', { value:o }, o.toUpperCase()));
  return s;
}
const fromSel = sel(['json','csv','yaml']);
const toSel = sel(['json','csv','yaml']);
toSel.value = 'csv';
const infer = el('input', { type:'checkbox' });
const protect = el('input', { type:'checkbox' });
function checkboxLabel(control, text) {
  return el('label', { style:{ display:'flex', alignItems:'center', gap:'.4rem', fontSize:'.84rem' } }, control, text);
}
const inferWrap = checkboxLabel(infer, 'Infer CSV numbers and booleans (may change identifiers)');
const protectWrap = checkboxLabel(protect, 'Escape spreadsheet formula-like values (changes cell text)');
const input = el('textarea', { rows:12, placeholder:'Paste data here…', spellcheck:false, 'aria-label':'Input data' });
const output = el('textarea', { rows:12, readOnly:true, spellcheck:false, 'aria-label':'Converted output' });
const status = el('div', { class:'gs-mono', style:{ fontSize:'.78rem', margin:'.5rem 0', minHeight:'1.2rem' }, 'aria-live':'polite' });
const fileInput = el('input', { type:'file', accept:'.json,.csv,.yaml,.yml,.txt', 'aria-label':'Choose data file', class:'gs-visually-hidden' });
const open = el('button', { type:'button', class:'gs-btn gs-btn-ghost', onclick:() => fileInput.click() }, 'Open file');
let basename = 'converted';
let reading = 0;

const dl = el('button', { class:'gs-btn gs-btn-primary', disabled:true, onclick:() => {
  const ext = toSel.value;
  const mime = ext === 'json' ? 'application/json' : ext === 'csv' ? 'text/csv' : 'text/yaml';
  download(output.value, basename + '.' + ext, mime + ';charset=utf-8');
} }, 'Download output');
const copy = el('button', { class:'gs-btn gs-btn-ghost', disabled:true, onclick:async () => {
  const ok = await copyText(output.value);
  copy.textContent = ok ? 'Copied' : 'Copy unavailable';
  setTimeout(() => { copy.textContent = 'Copy output'; }, 1200);
} }, 'Copy output');

function feedback(message, ok) {
  status.textContent = message;
  status.style.color = ok ? 'var(--green-dk)' : 'var(--gold)';
  dl.disabled = copy.disabled = !ok || !output.value;
}
function parse(text, fmt) {
  if (fmt === 'json') return JSON.parse(text);
  if (fmt === 'yaml') return loadYaml(text);
  const r = Papa.parse(text, { header:true, skipEmptyLines:true, dynamicTyping:infer.checked });
  if (r.errors.length) throw new Error(r.errors[0].message);
  if (r.meta.renamedHeaders && Object.keys(r.meta.renamedHeaders).length) {
    throw new Error('Duplicate CSV column names. Rename them before converting to avoid ambiguous data.');
  }
  return r.data;
}
function serialise(data, fmt) {
  if (fmt === 'json') return JSON.stringify(data, null, 2);
  if (fmt === 'yaml') return dumpYaml(data, { indent:2, lineWidth:100, noRefs:true });
  return Papa.unparse(csvTable(data), { escapeFormulae:protect.checked });
}
function run() {
  inferWrap.hidden = fromSel.value !== 'csv';
  inferWrap.style.display = inferWrap.hidden ? 'none' : 'flex';
  protectWrap.hidden = toSel.value !== 'csv';
  protectWrap.style.display = protectWrap.hidden ? 'none' : 'flex';
  const text = input.value;
  output.value = '';
  if (!text.trim()) { feedback('', false); return; }
  try {
    const data = parse(text, fromSel.value);
    const serialised = serialise(data, toSel.value);
    if (typeof serialised !== 'string') throw new Error('No value to convert.');
    output.value = serialised;
    const notes = [];
    if (fromSel.value === 'csv' && !infer.checked) notes.push('CSV values kept as text');
    if (toSel.value === 'csv' && protect.checked) notes.push('formula-like cells escaped');
    feedback('Valid — ' + fromSel.value.toUpperCase() + ' → ' + toSel.value.toUpperCase() + (notes.length ? ' · ' + notes.join(' · ') : ''), true);
  } catch (err) {
    feedback('Could not convert: ' + err.message, false);
  }
}
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (!file) return;
  const token = ++reading;
  // Clear stale output before attempting to open another file.
  input.value = output.value = '';
  feedback('Reading file…', false);
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file smaller than 5 MB.');
    const decoded = decodeTextBuffer(await file.arrayBuffer(), 'auto');
    if (token !== reading) return;
    const ext = file.name.split('.').at(-1).toLowerCase();
    if (['json','csv','yaml','yml'].includes(ext)) fromSel.value = ext === 'yml' ? 'yaml' : ext;
    basename = file.name.replace(/\.[^.]+$/, '') + '-converted';
    input.value = decoded.text;
    run();
  } catch (err) {
    if (token === reading) feedback('Could not open file: ' + err.message, false);
  }
});
input.addEventListener('input', () => { ++reading; run(); });
[infer,protect,fromSel,toSel].forEach(n => n.addEventListener('change', run));
const swap = el('button', { class:'gs-btn gs-btn-ghost', type:'button', onclick:() => {
  const from = fromSel.value;
  fromSel.value = toSel.value;
  toSel.value = from;
  if (output.value) input.value = output.value;
  run();
} }, 'Swap direction');
root.append(
  el('div', { class:'gs-toolbar', style:{ margin:'1rem 0 .6rem' } },
    el('label', {}, el('span', { class:'gs-label' }, 'from '), fromSel),
    el('span', { class:'gs-mono gs-muted', 'aria-hidden':'true' }, '→'),
    el('label', {}, el('span', { class:'gs-label' }, 'to '), toSel),
    swap, fileInput, open),
  el('div', { style:{ display:'grid', gap:'.3rem', marginBottom:'.6rem' } }, inferWrap, protectWrap),
  el('div', { class:'gs-two-col' }, input, output),
  status,
  el('div', { class:'gs-toolbar' }, dl, copy));
run();
