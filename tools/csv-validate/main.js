import { chrome, header, assurance, dropzone, download, el, fmtBytes } from '../../src/shell.js';
import { decodeTextBuffer } from '../../src/lib/text.js';
import { DELIMITERS, delimiterLabel } from '../../src/lib/csv.js';
import { CSV_VALIDATION_LIMITS, dropSyntheticFinalRecord, validateCsvRecords, csvValidationReport } from '../../src/lib/csv-validation.js';
import Papa from 'papaparse';

const root=chrome('CSV validator');
let buffer=null, result=null, parsed=null, context=null, file=null, sequence=0;
const required=new Set();
const select=(options,value,label)=>el('select',{'aria-label':label},...options.map(({value:key,label})=>el('option',{value:key,selected:key===value},label)));
const encoding=select([{value:'auto',label:'Auto-detect'},{value:'utf-8',label:'UTF-8'},{value:'windows-1252',label:'Windows-1252'},{value:'utf-16le',label:'UTF-16 LE'},{value:'utf-16be',label:'UTF-16 BE'}],'auto','File encoding');
const delimiter=select(DELIMITERS,'auto','Delimiter');
const hasHeader=el('input',{type:'checkbox',checked:true});
const fileInfo=el('p',{class:'gs-muted','aria-live':'polite'});
const status=el('p',{class:'gs-mono','aria-live':'polite',style:{overflowWrap:'anywhere',minHeight:'1rem'}});
const requiredFields=el('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(155px,1fr))',gap:'.35rem .7rem',maxHeight:'15rem',overflowY:'auto'}});
const requiredPanel=el('div',{class:'gs-card',hidden:true,style:{marginTop:'.8rem'}},
  el('h2',{style:{fontSize:'1rem',marginTop:0}},'Required columns'),
  el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'Select columns that must contain a value in every data record. Unselected blank fields are still counted, but not treated as required.'),requiredFields);
const results=el('div');
const validate=el('button',{class:'gs-btn gs-btn-primary',disabled:true,onclick:run},'Validate CSV');
const save=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:()=>{
  if(!result||!context)return;
  download(JSON.stringify(csvValidationReport(result,context),null,2),'csv-validation-report.json','application/json');
}},'Download issue report (JSON)');
const drop=dropzone('.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain', '<div style="font-family:var(--fh);color:var(--text);font-size:1.1rem">Drop a CSV or TSV, or choose a file</div><div class="gs-mono gs-muted" style="font-size:.75rem">Comma, tab, semicolon or pipe · up to 8 MB</div>',open);
const labels={
  parse:'Parsing problems',header:'Heading problems',width:'Records with wrong field count',blank:'Blank records',
  duplicates:'Exact duplicate records',missing:'Blank or missing fields',required:'Required fields missing',formula:'Possible spreadsheet formulas',
};
function reset(){
  result=null;parsed=null;context=null;required.clear();
  requiredFields.replaceChildren();requiredPanel.hidden=true;results.replaceChildren();save.disabled=true;
  status.textContent='';
}
async function open(next){
  const token=++sequence;buffer=null;file=null;reset();validate.disabled=true;
  fileInfo.textContent='Reading file…';drop.querySelector('input').value='';
  try{
    if(!next.size||next.size>CSV_VALIDATION_LIMITS.bytes)throw new Error('Choose a non-empty file no larger than 8 MB.');
    const nextBuffer=await next.arrayBuffer();
    if(token!==sequence)return;
    buffer=nextBuffer;file=next;fileInfo.textContent=`${file.name} · ${fmtBytes(file.size)}`;
    validate.disabled=false;run();
  }catch(error){
    if(token!==sequence)return;
    fileInfo.textContent='No file loaded.';status.textContent=error.message;
  }
}
for(const control of [encoding,delimiter,hasHeader])control.addEventListener('change',()=>{
  reset();if(buffer)status.textContent='Settings changed. Validate again to update findings.';
});
function run(){
  if(!buffer)return;
  reset();
  try{
    const decoded=decodeTextBuffer(buffer,encoding.value);
    if(/[\u0000\uFFFD]/.test(decoded.text))throw new Error('Decoding produced null or replacement characters. Try a different file encoding, or check that this is a text file.');
    // Probe separately, ignoring blanks, to keep real logical record positions.
    const guessed=delimiter.value==='auto' ? Papa.parse(decoded.text,{header:false,skipEmptyLines:'greedy',preview:20,dynamicTyping:false,delimitersToGuess:[',','\t',';','|']}) : null;
    const actual=delimiter.value==='auto'?(guessed.meta.delimiter||','):delimiter.value;
    const parsedFile=Papa.parse(decoded.text,{header:false,delimiter:actual,skipEmptyLines:false,dynamicTyping:false,preview:CSV_VALIDATION_LIMITS.records+2});
    if(parsedFile.meta.truncated)throw new Error('File has too many records. Split it into files of at most 50,000 data records.');
    parsed=dropSyntheticFinalRecord(parsedFile.data,decoded.text);
    if(parsed.length>CSV_VALIDATION_LIMITS.records+(hasHeader.checked?1:0))throw new Error('File has too many records. Split it into files of at most 50,000 data records.');
    context={hasHeader:hasHeader.checked,encoding:decoded.encoding,delimiter:actual};
    const parseErrors=[...parsedFile.errors,...(guessed?.errors||[]).filter(error=>error.code==='UndetectableDelimiter')];
    // Keep parser errors in memory only; results replace them with safe messages.
    context.parseErrors=parseErrors;
    report();
    requiredPanel.hidden=!result.columns.length;
    result.columns.forEach((name,i)=>{
      const checkbox=el('input',{type:'checkbox',onchange:()=>{
        if(checkbox.checked)required.add(i);else required.delete(i);
        report();
      }});
      requiredFields.append(el('label',{style:{display:'flex',alignItems:'start',gap:'.4rem',overflowWrap:'anywhere',fontSize:'.82rem'}},checkbox,`${i+1}. ${name}`));
    });
  }catch(error){reset();status.textContent=error.message;}
}
function report(){
  if(!parsed||!context)return;
  result=validateCsvRecords(parsed,{hasHeader:context.hasHeader,requiredColumns:[...required],parseErrors:context.parseErrors});
  save.disabled=false;
  const fallback=encoding.value==='auto'&&context.encoding==='windows-1252'?' · UTF-8 decoding failed; Windows-1252 assumed. Confirm the encoding.':'';
  status.textContent=`${result.dataRecords} data records · ${result.columns.length} columns · ${delimiterLabel(context.delimiter)} delimited · ${context.encoding.toUpperCase()}${fallback}`;
  const summary=el('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:'.5rem',margin:'.75rem 0'}},
    ...Object.entries(labels).map(([kind,label])=>el('div',{class:'gs-card',style:{padding:'.7rem'}},
      el('strong',{style:{fontSize:'1.35rem',display:'block'}},result.counts[kind].toLocaleString('en-GB')),
      el('span',{class:'gs-muted',style:{fontSize:'.77rem'}},label))));
  const rows=result.details.map(detail=>el('tr',{},
    el('td',{},detail.record??'—'),el('td',{},detail.column??'—'),
    el('td',{},detail.message)));
  const details=rows.length?el('div',{style:{overflowX:'auto'}},el('table',{style:{width:'100%'}},
      el('thead',{},el('tr',{},el('th',{scope:'col'},'Record'),el('th',{scope:'col'},'Column'),el('th',{scope:'col'},'Finding'))),el('tbody',{},...rows))):
    el('p',{},'No issues found by these checks.');
  results.replaceChildren(
    el('h2',{style:{fontSize:'1.3rem',marginBottom:'.25rem'}},'Validation results'),
    el('p',{class:'gs-muted',style:{fontSize:'.82rem'}},`${result.total.toLocaleString('en-GB')} findings. Counts can overlap. A blank optional field or repeated record may be intentional.`),
    summary,
    el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'Record numbers count logical CSV records, including the header and quoted multiline records, not physical text lines. The report includes positions and issue types, not field values.'),
    details,
    ...(result.truncated?[el('p',{class:'gs-muted'},`Showing the first ${result.details.length} findings; all findings remain included in the counts.`)]:[]));
}

root.append(header('tool · data','CSV validator','Check the structure and quality of a CSV or TSV before importing or sharing it. Nothing is repaired or changed automatically.'),
  assurance(),el('div',{style:{margin:'1rem 0'}},drop),fileInfo,
  el('div',{class:'gs-card',style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:'.6rem'}},
    el('label',{style:{display:'grid',gap:'.25rem'}},el('span',{class:'gs-label'},'Encoding'),encoding),
    el('label',{style:{display:'grid',gap:'.25rem'}},el('span',{class:'gs-label'},'Delimiter'),delimiter),
    el('label',{style:{display:'flex',alignItems:'center',gap:'.4rem'}},hasHeader,'First record contains headings')),
  el('div',{class:'gs-toolbar',style:{margin:'1rem 0'}},validate,save),status,requiredPanel,results,
  el('p',{class:'gs-muted',style:{marginTop:'1rem',fontSize:'.8rem'}},'The validator checks structural and selected field-presence rules; it does not establish a file’s accuracy, privacy or compatibility with a particular database. Limits: 50,000 data records and 250 columns.'));
