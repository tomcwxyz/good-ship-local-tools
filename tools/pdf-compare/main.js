import {chrome,header,assurance,el,download} from '../../src/shell.js';
import {PDF_COMPARE_LIMITS,planPagePairs,formatPixelPercent} from '../../src/lib/pdf-compare.js';
import {openComparisonDocument,renderComparison} from '../../src/lib/pdf-compare-render.js';

const root=chrome('Visual PDF comparison');
let busy=false,current=null,scanResults=[],scanPlan=null;
const status=el('p',{class:'gs-mono','aria-live':'polite',style:{overflowWrap:'anywhere',minHeight:'1.2rem'}},'Open two PDFs.');
const preview=el('div'),scanView=el('div');
const threshold=el('input',{type:'range',min:0,max:100,step:1,value:24,'aria-label':'Ignore pixel differences up to'});
const thresholdValue=el('span',{class:'gs-mono'},'24 / 255');
const compare=el('button',{class:'gs-btn gs-btn-primary',disabled:true,onclick:showPair},'Compare pages');
const scan=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:scanPages},'Scan up to 25 page pairs');
const next=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:()=>stepPages(1)},'Next pair');
const previous=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:()=>stepPages(-1)},'Previous pair');
const clear=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:clearDocuments},'Clear PDFs');
const report=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:saveReport},'Download scan report (JSON)');

function makeSide(name){
  const input=el('input',{type:'file',accept:'.pdf,application/pdf',class:'gs-visually-hidden','aria-label':`Choose ${name.toLowerCase()} PDF`});
  const choose=el('button',{class:'gs-btn gs-btn-ghost',onclick:()=>input.click()},`Choose ${name.toLowerCase()} PDF`);
  const label=el('p',{class:'gs-mono gs-muted','aria-live':'polite',style:{overflowWrap:'anywhere',fontSize:'.78rem'}},'No file selected.');
  const page=el('input',{type:'number',min:1,max:1,step:1,value:1,disabled:true,'aria-label':`${name} page number`});
  const side={input,choose,label,page,document:null,name};
  input.addEventListener('change',()=>{
    const file=input.files?.[0];input.value='';if(file&&!busy)openSide(side,file);
  });
  page.addEventListener('input',()=>{
    releasePreview();status.textContent='Page selection changed. Compare the selected pages.';updateControls();
  });
  side.panel=el('div',{class:'gs-card'},el('h2',{style:{fontSize:'1.12rem',margin:'0 0 .5rem'}},name),
    input,choose,label,el('label',{},'Page ',page));
  return side;
}
const original=makeSide('Original'),revised=makeSide('Revised');
const sides=[original,revised];
function valid(side){
  const v=side.page.valueAsNumber;
  return !!side.document&&Number.isSafeInteger(v)&&v>=1&&v<=side.document.doc.numPages;
}
function updateControls(){
  const ready=sides.every(valid);
  for(const side of sides){side.input.disabled=side.choose.disabled=busy;side.page.disabled=busy||!side.document;}
  threshold.disabled=busy;
  compare.disabled=scan.disabled=busy||!ready;
  previous.disabled=busy||!ready||sides.some(s=>s.page.valueAsNumber<=1);
  next.disabled=busy||!ready||sides.some(s=>s.page.valueAsNumber>=s.document?.doc.numPages);
  clear.disabled=busy||!sides.some(s=>s.document);
  report.disabled=busy||!scanResults.length;
  for(const b of scanView.querySelectorAll('button'))b.disabled=busy;
}
function releasePreview(){
  for(const canvas of current?.canvases||[]){canvas.width=1;canvas.height=1;}
  current=null;preview.replaceChildren();
}
function resetScan(){scanResults=[];scanPlan=null;scanView.replaceChildren();report.disabled=true;}
async function closeSide(side){
  const doc=side.document;side.document=null;
  if(doc)await doc.close();
}
async function openSide(side,file){
  busy=true;releasePreview();resetScan();updateControls();
  side.label.textContent='Opening locally…';status.textContent=`Opening ${side.name.toLowerCase()} PDF…`;
  try{
    await closeSide(side);
    side.document=await openComparisonDocument(file);
    side.page.max=side.document.doc.numPages;side.page.value=1;
    side.label.textContent=`${file.name} · ${side.document.doc.numPages} page(s)`;
    status.textContent=sides.every(valid)?'Both PDFs are ready. Choose a page pair to compare.':'Open the other PDF to compare.';
  }catch(error){
    side.label.textContent='Could not open PDF: '+error.message;
    status.textContent='The selected document was not opened.';
  }finally{busy=false;updateControls();}
}
async function clearDocuments(){
  if(busy)return;
  busy=true;releasePreview();resetScan();updateControls();
  await Promise.allSettled(sides.map(closeSide));
  for(const side of sides){side.label.textContent='No file selected.';side.page.value=1;side.page.max=1;}
  status.textContent='Open two PDFs.';busy=false;updateControls();
}
function stepPages(step){
  if(busy||!sides.every(valid))return;
  if(sides.some(s=>s.page.valueAsNumber+step<1||s.page.valueAsNumber+step>s.document.doc.numPages))return;
  for(const side of sides)side.page.value=side.page.valueAsNumber+step;
  showPair();
}
function canvasPanel(title,canvas,detail){
  canvas.style.cssText='width:100%;height:auto;display:block;border:1px solid var(--border);background:white;';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title);
  return el('div',{},el('h3',{style:{fontSize:'1rem',margin:'.25rem 0'}},title),
    el('p',{class:'gs-muted',style:{fontSize:'.78rem',margin:'.25rem 0'}},detail),canvas);
}
function dimensionLabel(size){return size.map(n=>(n*25.4/72).toFixed(1)).join(' × ')+' mm';}
function describe(result){
  return result.sizeChanged
    ?(result.changed?'Visual differences and page size change':'Page size change; no pixel differences detected')
    :(result.changed?'Visual differences detected':'No pixel differences detected');
}
function displayPair(result){
  const [left,right,overlay]=result.canvases;
  const note=`${formatPixelPercent(result.percent)} of shared render area · ${result.changed.toLocaleString('en-GB')} pixels above threshold · ${result.width} × ${result.height} px`;
  const save=el('button',{class:'gs-btn gs-btn-ghost',onclick:()=>overlay.toBlob(blob=>{
    if(blob)download(blob,'pdf-comparison-highlight.png','image/png');else status.textContent='Could not encode the highlight image.';
  },'image/png')},'Download highlighted page (PNG)');
  preview.append(el('div',{class:'gs-card',style:{marginTop:'.8rem'}},
    el('h2',{style:{fontSize:'1.3rem',margin:'.1rem 0'}},describe(result)),
    el('p',{class:'gs-mono',style:{fontSize:'.8rem'}},note),
    el('div',{class:'gs-two-col'},
      canvasPanel(`Original page ${result.original}`,left,dimensionLabel(result.originalSize)),
      canvasPanel(`Revised page ${result.revised}`,right,dimensionLabel(result.revisedSize))),
    el('div',{style:{marginTop:'.9rem'}},canvasPanel('Highlighted differences',overlay,'Magenta marks changed pixels; pale grey shows the original for context.')),
    el('p',{class:'gs-muted',style:{fontSize:'.76rem'}},'The highlighted image contains visible document content. Share it only if appropriate.'),save));
}
async function showPair(){
  if(busy||!sides.every(valid))return;
  busy=true;releasePreview();updateControls();
  status.textContent='Rendering selected pages…';
  try{
    current=await renderComparison(original.document.doc,revised.document.doc,original.page.valueAsNumber,revised.page.valueAsNumber,{threshold:Number(threshold.value)});
    displayPair(current);status.textContent=`Compared original page ${current.original} with revised page ${current.revised}.`;
  }catch(error){releasePreview();status.textContent='Could not compare pages: '+error.message;}
  finally{busy=false;updateControls();}
}
function renderScan(){
  if(!scanPlan)return;
  const changes=scanResults.filter(r=>!r.error&&(r.changed||r.sizeChanged)).length;
  const failed=scanResults.filter(r=>r.error).length;
  const summary=`${scanResults.length} page pairs compared · ${changes} with detected differences · ${failed} failed`;
  const remaining=scanPlan.pairedRemaining?` ${scanPlan.pairedRemaining} more paired pages beyond this batch; select a later starting pair to continue.`:'';
  const unmatched=(scanPlan.unmatchedOriginal||scanPlan.unmatchedRevised)?` Unpaired pages after these starting positions: ${scanPlan.unmatchedOriginal} original, ${scanPlan.unmatchedRevised} revised.`:'';
  scanView.replaceChildren(el('h2',{style:{fontSize:'1.25rem'}},'Page scan'),
    el('p',{class:'gs-mono'},summary),
    el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},`Matched by page position from original ${scanPlan.pairs[0].original} and revised ${scanPlan.pairs[0].revised}; threshold ${scanPlan.threshold}.`+remaining+unmatched),
    el('div',{style:{overflowX:'auto'}},el('table',{style:{width:'100%'}},
      el('thead',{},el('tr',{},...['Original','Revised','Changed area','Finding','Review'].map(s=>el('th',{scope:'col'},s)))),
      el('tbody',{},...scanResults.map(r=>el('tr',{},
        el('td',{},r.original),el('td',{},r.revised),el('td',{},r.error?'—':formatPixelPercent(r.percent)),
        el('td',{},r.error?'Could not render':describe(r)),el('td',{},el('button',{class:'gs-btn gs-btn-ghost',disabled:busy,onclick:()=>{
          original.page.value=r.original;revised.page.value=r.revised;showPair();
        },'aria-label':`Review original ${r.original}, revised ${r.revised}`},'Review'))))))));
}
async function scanPages(){
  if(busy||!sides.every(valid))return;
  busy=true;releasePreview();resetScan();updateControls();
  try{
    scanPlan={...planPagePairs(original.document.doc.numPages,revised.document.doc.numPages,original.page.valueAsNumber,revised.page.valueAsNumber),threshold:Number(threshold.value)};
    for(let i=0;i<scanPlan.pairs.length;i++){
      const pair=scanPlan.pairs[i];status.textContent=`Scanning pair ${i+1} of ${scanPlan.pairs.length}…`;
      try{
        scanResults.push(await renderComparison(original.document.doc,revised.document.doc,pair.original,pair.revised,{threshold:scanPlan.threshold,showImages:false}));
      }catch{scanResults.push({...pair,error:true});}
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    renderScan();status.textContent='Scan finished. Select a pair to review the rendered differences.';
  }catch(error){status.textContent='Could not scan pages: '+error.message;}
  finally{busy=false;updateControls();}
}
function saveReport(){
  if(!scanPlan||!scanResults.length)return;
  const rows=scanResults.map(({original,revised,changed,total,percent,sizeChanged,error})=>({original,revised,changed,total,percent,sizeChanged,error:!!error}));
  download(JSON.stringify({version:1,method:'Same-scale rendered RGB comparison; paired by selected page positions.',
    threshold:scanPlan.threshold,pairedRemaining:scanPlan.pairedRemaining,unmatchedOriginal:scanPlan.unmatchedOriginal,unmatchedRevised:scanPlan.unmatchedRevised,results:rows,
    limitation:'Only visible rendering at the tested resolution was compared; not proof of document equality.'},null,2),'pdf-visual-comparison-report.json','application/json');
}
threshold.addEventListener('input',()=>{
  thresholdValue.textContent=`${threshold.value} / 255`;releasePreview();resetScan();
  status.textContent='Sensitivity changed. Compare or scan again.';updateControls();
});
window.addEventListener('pagehide',()=>{releasePreview();for(const side of sides)closeSide(side).catch(()=>{});});
root.append(header('tool · compare','Visual PDF comparison','Compare two PDF versions side by side, highlight visible changes and scan page pairs without uploading them.'),
  assurance(),el('div',{class:'gs-two-col',style:{margin:'1rem 0'}},original.panel,revised.panel),
  el('div',{class:'gs-card',style:{padding:'.8rem'}},el('label',{class:'gs-toolbar'},'Ignore pixel differences up to ',threshold,thresholdValue),
    el('p',{class:'gs-muted',style:{fontSize:'.78rem',margin:'.3rem 0'}},'Lower threshold is more sensitive to small colour and anti-aliasing differences. Pages are rendered at the same scale, aligned top-left.')),
  el('div',{class:'gs-toolbar',style:{margin:'1rem 0'}},compare,previous,next,scan,clear),status,preview,scanView,report,
  el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'This is a visual aid, not proof two PDFs are identical. Hidden text, metadata, signatures, attachments and interactive content are not compared. Rendering and fonts may differ from other PDF viewers. Pages are paired by position; manually choose matching pages after insertions. Up to 60 MB per PDF, scan up to 25 pairs at a time.'));
updateControls();
