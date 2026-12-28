import { chrome, header, assurance, dropzoneMulti, download, el, fmtBytes } from '../../src/shell.js';
import { IMAGE_PDF_PROFILES, moveImage, validateImageSelection } from '../../src/lib/images-to-pdf.js';
import { buildImagePdf } from '../../src/lib/image-pdf-build.js';
import { rasterizeForPdf } from '../../src/lib/image-pdf-raster.js';

const root = chrome('Images to PDF');
let files = [], busy = false, output = null, dragIndex = null;
const status=el('p',{'aria-live':'polite',class:'gs-mono',style:{minHeight:'1.3rem',overflowWrap:'anywhere'}});
const count=el('p',{class:'gs-muted','aria-live':'polite'});
const list=el('ol',{style:{listStyle:'none',padding:0,margin:'0 0 1rem',display:'grid',gap:'.4rem'}});
const select=(options,value,label)=>el('select',{'aria-label':label},...options.map(([key,label])=>el('option',{value:key,selected:key===value},label)));
const paper=select([['a4','A4'],['letter','US Letter']],'a4','Page size');
const orientation=select([['auto','Match each image'],['portrait','Portrait'],['landscape','Landscape']],'auto','Page orientation');
const margin=select([['0','None'],['5','5 mm'],['10','10 mm'],['20','20 mm'],['30','30 mm']],'10','Page margins');
const quality=select(Object.entries(IMAGE_PDF_PROFILES).map(([key,p])=>[key,p.label]),'balanced','Image quality');
const filename=el('input',{type:'text',value:'images.pdf','aria-label':'PDF filename',style:{width:'100%',maxWidth:'20rem'}});
const create=el('button',{class:'gs-btn gs-btn-primary',disabled:true,onclick:generate},'Create PDF');
const save=el('button',{class:'gs-btn gs-btn-primary',disabled:true,onclick:()=>{
  if (!output) return;
  let name=filename.value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,'-') || 'images.pdf';
  if (!/\.pdf$/i.test(name)) name+='.pdf';
  download(output,name,'application/pdf');
}},'Download PDF');
const clear=el('button',{class:'gs-btn gs-btn-ghost',disabled:true,onclick:()=>{
  files=[];invalidate();renderList();
}},'Clear images');
const drop=dropzoneMulti('.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  '<div style="font-family:var(--fh);color:var(--text);font-size:1.1rem">Drop images here or choose files</div><div class="gs-mono gs-muted" style="font-size:.75rem">JPEG · PNG · WebP · up to 40 images</div>',
  incoming=>{
    if(busy)return;
    try {
      const next=[...files,...incoming];validateImageSelection(next);
      files=next;invalidate();renderList();
    }catch(error){status.textContent=error.message;}
    drop.querySelector('input').value='';
  });
const controls=[paper,orientation,margin,quality];
const labelled=(label,control)=>el('label',{style:{display:'grid',gap:'.25rem'}},el('span',{class:'gs-label'},label),control);
for(const control of controls)control.addEventListener('change',invalidate);

function invalidate(){
  output=null;save.disabled=true;status.textContent='';
}
function move(from,to,focus){
  if(busy || from===to)return;
  files=moveImage(files,from,to);invalidate();renderList();
  if(focus) document.getElementById(`move-${to}-${focus}`)?.focus();
}
function renderList(){
  list.replaceChildren();
  const total=files.reduce((n,file)=>n+file.size,0);
  count.textContent=files.length?`${files.length} image${files.length===1?'':'s'} · ${fmtBytes(total)} · one page per image`:'Add one or more images to begin.';
  for(let i=0;i<files.length;i++){
    const file=files[i];
    const button=(text,label,onclick,disabled=false,id)=>el('button',{class:'gs-btn gs-btn-ghost',type:'button','aria-label':label,onclick,disabled:busy||disabled,id},text);
    const row=el('li',{class:'gs-card',draggable:!busy,style:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'.5rem',padding:'.6rem',cursor:busy?'default':'grab'}},
      el('span',{class:'gs-mono',style:{flex:'1 1 10rem',minWidth:0,overflowWrap:'anywhere'}},`${i+1}. ${file.name}`,
        el('span',{class:'gs-muted',style:{display:'block',fontSize:'.73rem'}},fmtBytes(file.size))),
      el('div',{class:'gs-toolbar'},
        button('↑',`Move ${file.name} up`,()=>move(i,i-1,'up'),i===0,`move-${i}-up`),
        button('↓',`Move ${file.name} down`,()=>move(i,i+1,'down'),i===files.length-1,`move-${i}-down`),
        button('Remove',`Remove ${file.name}`,()=>{files.splice(i,1);invalidate();renderList();})));
    row.addEventListener('dragstart',event=>{
      if(busy){event.preventDefault();return;}
      dragIndex=i;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(i));
    });
    row.addEventListener('dragover',event=>{
      if(dragIndex!==null&&!busy){event.preventDefault();event.dataTransfer.dropEffect='move';}
    });
    row.addEventListener('drop',event=>{
      if(dragIndex===null||busy)return;
      event.preventDefault();const from=dragIndex;dragIndex=null;move(from,i);
    });
    row.addEventListener('dragend',()=>{dragIndex=null;});
    list.append(row);
  }
  create.disabled=busy||!files.length;clear.disabled=busy||!files.length;
  drop.querySelector('input').disabled=busy;drop.setAttribute('aria-disabled',String(busy));
  for(const control of controls)control.disabled=busy;
  save.disabled=busy||!output;
}
async function generate(){
  if(busy||!files.length)return;
  invalidate();busy=true;renderList();
  try{
    output=await buildImagePdf([...files],{paper:paper.value,orientation:orientation.value,marginMm:Number(margin.value),profile:quality.value},rasterizeForPdf,
      (n,total,name)=>{status.textContent=`Preparing page ${n} of ${total} · ${name}`;});
    status.textContent=`PDF ready · ${files.length} page${files.length===1?'':'s'} · ${fmtBytes(output.byteLength)}`;
  }catch(error){
    output=null;status.textContent=`PDF not created. ${error.message}`;
  }finally{busy=false;renderList();}
}

root.append(header('tool · files','Images to PDF','Make one PDF from JPEG, PNG and WebP images. Arrange your pages, choose paper and quality, then download the new PDF.'),
  assurance('Images are processed on your device. Original files are not changed or uploaded.'),
  el('div',{style:{margin:'1rem 0'}},drop),count,
  el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'Drag the files into page order, or use the up and down buttons.'),
  list,clear,
  el('div',{class:'gs-card',style:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:'.8rem',margin:'1rem 0'}},
    labelled('Paper size',paper),labelled('Orientation',orientation),labelled('Margins',margin),labelled('Image quality',quality)),
  el('p',{class:'gs-muted',style:{fontSize:'.8rem'}},'Images are re-encoded as still images on white pages, with no source EXIF or searchable text. All presets may downsample; PNG is useful for text and diagrams. Limits: 25 MB per image, 120 MB input, 45 megapixels combined output and 80 MB final PDF.'),
  labelled('Filename',filename),
  el('div',{class:'gs-toolbar',style:{margin:'1rem 0'}},create,save),status);
renderList();
