import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

const distDir = path.resolve(process.argv[2] || 'dist');
// The runner is copied outside the checkout; the source manifest lives beside dist.
const { TOOLS } = await import(pathToFileURL(path.resolve(distDir, '../src/tools.js')).href);
const expectedHtmlFiles = TOOLS.length + 1;
const smokePdf = Buffer.from('JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgKHB5cGRmKQovVGl0bGUgKFNtb2tlIFBERikKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9Db3VudCAxCi9LaWRzIFsgNCAwIFIgXQo+PgplbmRvYmoKMyAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjQgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1Jlc291cmNlcyA8PAo+PgovTWVkaWFCb3ggWyAwLjAgMC4wIDMwMCA0MDAgXQovUGFyZW50IDIgMCBSCj4+CmVuZG9iagp4cmVmCjAgNQowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA3MyAwMDAwMCBuIAowMDAwMDAwMTMyIDAwMDAwIG4gCjAwMDAwMDAxODEgMDAwMDAgbiAKdHJhaWxlcgo8PAovU2l6ZSA1Ci9Sb290IDMgMCBSCi9JbmZvIDEgMCBSCj4+CnN0YXJ0eHJlZgoyNzUKJSVFT0YK', 'base64');

const smokeLandscapePng=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGP4ICIHQQxwFgBI+AbNjDFuKAAAAABJRU5ErkJggg==','base64');
const smokePortraitPng=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAEElEQVR4nGNgdXsGRAwoFABF3gcnCr0ANwAAAABJRU5ErkJggg==','base64');

function makeComparisonPdf(draw) {
  const stream=draw?'0.2 0.4 0.8 rg\n20 40 90 100 re f\n':'q\nQ\n';
  const objs=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Resources << >> /Contents 4 0 R >>',
    '<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'endstream',
  ];
  let text='%PDF-1.4\n';const offsets=[0];
  objs.forEach((obj,i)=>{offsets.push(Buffer.byteLength(text));text+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
  const xref=Buffer.byteLength(text);
  text+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n';
  for(const offset of offsets.slice(1))text+=String(offset).padStart(10,'0')+' 00000 n \n';
  text+='trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(text);
}

async function findHtml(dir) {
  const entries = await readdir(dir, { withFileTypes:true });
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await findHtml(full));
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out.sort();
}

function rel(file) { return path.relative(distDir, file).split(path.sep).join('/'); }
function isNetworkUrl(value) {
  try { return ['http:','https:','ws:','wss:'].includes(new URL(value).protocol); }
  catch { return false; }
}

async function waitForBody(page, predicate, description, timeout = 10_000) {
  try { await page.waitForFunction(predicate, null, { timeout }); }
  catch (error) {
    const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ').trim();
    throw new Error(`${description} did not become ready. Body: ${body.slice(0, 1200)}`, { cause:error });
  }
}

async function smokePage(browser, browserName, file) {
  const page = await browser.newPage();
  const failures = [];
  const networkRequests = [];
  page.on('pageerror', error => failures.push(`page error: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') failures.push(`console error: ${message.text()}`); });
  page.on('request', request => { if (isNetworkUrl(request.url())) networkRequests.push(request.url()); });

  try {
    await page.goto(pathToFileURL(file).href, { waitUntil:'load', timeout:15_000 });
    await page.waitForTimeout(120);
    const state = await page.evaluate(() => ({
      title:document.title.trim(), text:document.body?.innerText?.trim() || '',
      externalAssets:[...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')].map(node => node.getAttribute('src') || node.getAttribute('href')),
    }));
    if (!state.title) failures.push('document title is empty');
    if (state.text.length < 20) failures.push('page rendered less than 20 characters of visible text');
    if (state.externalAssets.length) failures.push(`external asset elements found: ${state.externalAssets.join(', ')}`);

    const relative = rel(file);
    if (relative === 'tools/document-markdown/index.html') {
      await page.locator('input[type="file"]').setInputFiles({
        name:'people.csv',
        mimeType:'text/csv',
        buffer:Buffer.from('Name,Role\\nAda,Researcher\\nGrace,Engineer\\n'),
      });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        const output = document.querySelector('textarea')?.value || '';
        return text.includes('Converted people.csv') &&
          output.includes('|') &&
          ['Name', 'Role', 'Ada', 'Researcher', 'Grace', 'Engineer'].every(value => output.includes(value));
      }, `${browserName} Document to Markdown fixture`, 20_000);
    }

    if (relative === 'tools/convert/index.html') {
      await page.getByRole('textbox', { name:'Input data' }).fill('[{"id":"001"},{"id":"002","later":"keep"}]');
      await page.waitForFunction(() => document.querySelector('textarea[aria-label="Converted output"]')?.value.includes('later'), null, { timeout:10_000 });
      const converted = await page.getByRole('textbox', { name:'Converted output' }).inputValue();
      if (!converted.includes('001') || !converted.includes('keep')) failures.push('Data converter lost late columns or identifiers.');
    }
    if (relative === 'tools/pdf-text/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'smoke.pdf', mimeType:'application/pdf', buffer:smokePdf });
      await waitForBody(page, () => (document.body?.innerText || '').includes('1 page(s)'), `${browserName} PDF text file open`);
      await page.getByRole('button', { name:'Extract text', exact:true }).click();
      await waitForBody(page, () => (document.body?.innerText || '').includes('No extractable text on the selected pages'), `${browserName} PDF text blank page`);
      if (await page.getByRole('button', {name:'Download TXT'}).isEnabled()) failures.push('PDF text extractor offers a blank export.');
    }

    if (relative === 'tools/hash/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'smoke.txt', mimeType:'text/plain', buffer:Buffer.from('sets browser smoke test\n') });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('1 file hashed') && /\b[0-9a-f]{64}\b/i.test(text);
      }, `${browserName} checksum fixture`);
    }

    if (relative === 'tools/secret/index.html') {
      const output = page.locator('#secret-output');
      await page.waitForFunction(() => {
        const value = document.querySelector('#secret-output')?.value || '';
        return value.length >= 40;
      }, null, { timeout:10_000 });
      await page.locator('#secret-format').selectOption('hex');
      await page.locator('#secret-strength').selectOption('256');
      const secretState = await page.evaluate(() => ({
        secret:document.querySelector('#secret-output')?.value || '',
        env:document.querySelector('#secret-env-line')?.value || '',
        command:document.querySelector('#secret-command')?.value || '',
      }));
      if (!/^[0-9a-f]{64}$/.test(secretState.secret)) failures.push(`secret fixture was not 256-bit hex: ${secretState.secret}`);
      if (!secretState.env.endsWith(secretState.secret)) failures.push('secret .env output does not contain the generated value');
      if (secretState.command !== 'openssl rand -hex 32') failures.push(`unexpected secret terminal command: ${secretState.command}`);
    }

    if (relative === 'tools/csv/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'smoke.tsv', mimeType:'text/tab-separated-values', buffer:Buffer.from('Name\tEmail\nAda\tada@example.org\nGrace\tgrace@example.org\n') });
      await waitForBody(page, () => (document.body?.innerText || '').includes('Download clean file'), `${browserName} CSV/TSV editor`);
      const csvState = await page.evaluate(() => ({
        text:document.body?.innerText || '', cells:[...document.querySelectorAll('tbody td')].map(node => node.textContent?.trim() || ''), selectValues:[...document.querySelectorAll('select')].map(node => node.value),
      }));
      for (const expected of ['Ada','ada@example.org','Grace','grace@example.org']) if (!csvState.cells.includes(expected)) failures.push(`TSV fixture cell missing: ${expected}`);
      if (!csvState.text.toLowerCase().includes('tab delimited')) failures.push(`TSV auto-detection did not report tab delimiter (select values: ${JSON.stringify(csvState.selectValues)})`);
    }

    if (relative === 'tools/csv-validate/index.html') {
      await page.locator('input[type="file"]').setInputFiles({
        name:'quality.csv',mimeType:'text/csv',
        buffer:Buffer.from('Name,Name,ID\nAda,a,001\nAda,a,001\nJo,b\n')
      });
      await waitForBody(page,()=> (document.body?.innerText || '').includes('Validation results'), `${browserName} CSV validator`);
      const content=await page.locator('body').innerText();
      if (!content.includes('Heading duplicates column 1') || !content.includes('Exact duplicate of record 2') || !content.includes('Expected 3 fields; found 2')) failures.push('CSV validator did not report structural and duplicate issues.');
      await page.getByRole('checkbox',{name:'3. ID',exact:true}).check();
      await waitForBody(page,()=> (document.body?.innerText || '').includes('Required field is blank or missing'), `${browserName} CSV required field`);
      if (!(await page.getByRole('button',{name:'Download issue report (JSON)'}).isEnabled())) failures.push('CSV validation report export not ready.');
    }

    if (relative === 'tools/images-to-pdf/index.html') {
      await page.locator('input[type="file"]').setInputFiles([
        {name:'portrait.png',mimeType:'image/png',buffer:smokePortraitPng},
        {name:'landscape.png',mimeType:'image/png',buffer:smokeLandscapePng}
      ]);
      await page.getByRole('button',{name:'Move landscape.png up'}).click();
      if (!(await page.locator('ol li').first().innerText()).includes('landscape.png')) failures.push('Image ordering did not update.');
      await page.getByRole('combobox',{name:'Image quality'}).selectOption('png');
      await page.getByRole('button',{name:'Create PDF',exact:true}).click();
      await waitForBody(page,()=> (document.body?.innerText || '').includes('PDF ready · 2 pages'), `${browserName} images to PDF export`, 15000);
      await page.evaluate(()=>{
        const originalClick=HTMLAnchorElement.prototype.click;
        const originalUrl=URL.createObjectURL.bind(URL);
        URL.createObjectURL=blob=>{window.__setsSmokeBlob=blob; return originalUrl(blob);};
        HTMLAnchorElement.prototype.click=function(){if(this.download){window.__setsSmokeName=this.download;return;}return originalClick.call(this);};
      });
      await page.getByRole('button',{name:'Download PDF',exact:true}).click();
      const generated=await page.evaluate(async()=>{
        const blob=window.__setsSmokeBlob;
        if(!blob)return null;
        const prefix=String.fromCharCode(...new Uint8Array(await blob.slice(0,5).arrayBuffer()));
        return {prefix,name:window.__setsSmokeName,size:blob.size};
      });
      if(!generated||generated.prefix!=='%PDF-'||generated.name!=='images.pdf'||generated.size<100) failures.push('Images to PDF did not generate a valid PDF download.');
    }

    if (relative === 'tools/image/index.html') {
      await page.getByRole('combobox',{name:'Output image format'}).selectOption('jpeg');
      await page.locator('input[type="file"]').setInputFiles({name:'landscape.png',mimeType:'image/png',buffer:smokeLandscapePng});
      await page.getByRole('button',{name:'Download',exact:true}).waitFor();
      if ((await page.getByRole('combobox',{name:'Output image format'}).inputValue()) !== 'jpeg') failures.push('Image output preset was not retained after opening the file.');
      await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(button=>button.textContent==='Download'&&!button.disabled),null,{timeout:10000});
    }

    if (relative === 'tools/image-compress/index.html') {
      const png=await page.evaluate(()=>{
        const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
        const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(128,128);
        let seed=12345;
        for(let i=0;i<pixels.data.length;i+=4){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          pixels.data[i]=seed&255;pixels.data[i+1]=(seed>>>8)&255;pixels.data[i+2]=(seed>>>16)&255;pixels.data[i+3]=255;
        }
        ctx.putImageData(pixels,0,0);return canvas.toDataURL('image/png').split(',')[1];
      });
      await page.locator('input[type="file"]').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
      await page.getByRole('combobox',{name:'Output format'}).selectOption('image/jpeg');
      await page.getByRole('spinbutton',{name:'Target size (KB)'}).fill('12');
      await page.getByRole('button',{name:'Compress images',exact:true}).click();
      await waitForBody(page,()=> (document.body?.innerText||'').includes('Finished · 1 smaller'),`${browserName} image compression`,15000);
      const body=await page.locator('body').innerText();
      if(!body.includes('Target met'))failures.push('Image compressor did not reach a reasonable target.');
      await page.getByRole('button',{name:'Preview',exact:true}).click();
      if(await page.locator('img[alt="Compressed copy"]').count()!==1)failures.push('Image compressor did not provide preview.');
      if(!(await page.getByRole('button',{name:'Download smaller images (ZIP)'}).isEnabled()))failures.push('Smaller images ZIP not enabled.');
      await page.evaluate(()=>{
        const originalClick=HTMLAnchorElement.prototype.click,originalUrl=URL.createObjectURL.bind(URL);
        URL.createObjectURL=blob=>{window.__setsCompressionBlob=blob;return originalUrl(blob);};
        HTMLAnchorElement.prototype.click=function(){if(this.download){window.__setsCompressionName=this.download;return;}return originalClick.call(this);};
      });
      await page.getByRole('button',{name:'Download compressed image',exact:true}).click();
      const generated=await page.evaluate(async()=>{
        const blob=window.__setsCompressionBlob;if(!blob)return null;
        return {name:window.__setsCompressionName,size:blob.size,mime:blob.type,prefix:[...new Uint8Array(await blob.slice(0,3).arrayBuffer())]};
      });
      if(!generated||generated.name!=='fixture-compressed.jpg'||generated.size>12*1024||generated.mime!=='image/jpeg'||String(generated.prefix)!=='255,216,255')failures.push('Image compressor did not export a real JPEG within target.');
    }

    if (relative === 'tools/pdf-compare/index.html') {
      await page.getByLabel('Choose original PDF').setInputFiles({name:'original.pdf',mimeType:'application/pdf',buffer:makeComparisonPdf(false)});
      await waitForBody(page,()=> (document.body?.innerText||'').includes('original.pdf · 1 page(s)'),`${browserName} original PDF`);
      await page.getByLabel('Choose revised PDF').setInputFiles({name:'revised.pdf',mimeType:'application/pdf',buffer:makeComparisonPdf(true)});
      await page.getByRole('button',{name:'Compare pages',exact:true}).click();
      await page.getByRole('heading',{name:'Visual differences detected',exact:true}).waitFor({timeout:15000});
      if(await page.locator('canvas[aria-label="Highlighted differences"]').count()!==1)failures.push('PDF comparison did not provide highlighted canvas.');
      await page.getByRole('button',{name:'Scan up to 25 page pairs'}).click();
      await waitForBody(page,()=> (document.body?.innerText||'').includes('1 page pairs compared · 1 with detected differences · 0 failed'),`${browserName} PDF comparison scan`);
      if(!(await page.getByRole('button',{name:'Download scan report (JSON)'}).isEnabled()))failures.push('PDF scan report unavailable.');
      // Replacing one side must not invalidate the other PDF worker.
      await page.getByLabel('Choose revised PDF').setInputFiles({name:'identical.pdf',mimeType:'application/pdf',buffer:makeComparisonPdf(false)});
      await waitForBody(page,()=> (document.body?.innerText||'').includes('identical.pdf · 1 page(s)'),`${browserName} replace revised PDF`);
      await page.getByRole('button',{name:'Compare pages',exact:true}).click();
      await page.getByRole('heading',{name:'No pixel differences detected',exact:true}).waitFor({timeout:15000});
    }

    if (relative === 'tools/privacy-find/index.html') {
      const textarea = page.locator('textarea');
      await textarea.fill('Contact ada@example.org at NE1 4ST.');
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('Email address') && text.includes('UK postcode') && text.includes('possible match');
      }, `${browserName} personal-data finder fixture`);
    }

    if (relative === 'tools/pseudonymise/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'people.csv', mimeType:'text/csv', buffer:Buffer.from('Name,Email\nAda,ada@example.org\nAda,ada@example.org\n') });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('column actions') && text.includes('Download transformed data');
      }, `${browserName} pseudonymiser fixture`);
    }

    if (relative === 'tools/preflight/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'publish.txt', mimeType:'text/plain', buffer:Buffer.from('Contact ada@example.org before publishing.\n') });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('publish.txt') && text.toLowerCase().includes('possible email address match');
      }, `${browserName} publication preflight fixture`);
    }

    if (relative === 'tools/pdf/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'smoke.pdf', mimeType:'application/pdf', buffer:smokePdf });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('1 page in output') && text.includes('Export PDF');
      }, `${browserName} PDF workbench fixture`, 15_000);
    }

    if (relative === 'tools/pdf-sanitise/index.html') {
      await page.locator('input[type="file"]').setInputFiles({ name:'smoke.pdf', mimeType:'application/pdf', buffer:smokePdf });
      await waitForBody(page, () => {
        const text = document.body?.innerText || '';
        return text.includes('Create structural clean copy') && text.includes('1 page');
      }, `${browserName} PDF sanitiser inspection`, 15_000);

      await page.evaluate(() => {
        window.__setsSmokeDownload = null;
        window.__setsSmokeBlob = null;
        const originalClick = HTMLAnchorElement.prototype.click;
        const originalCreateObjectURL = URL.createObjectURL.bind(URL);
        URL.createObjectURL = function smokeCaptureBlob(blob) {
          window.__setsSmokeBlob = blob;
          return originalCreateObjectURL(blob);
        };
        HTMLAnchorElement.prototype.click = function smokeCaptureClick() {
          if (this.download) {
            window.__setsSmokeDownload = { filename:this.download };
            return;
          }
          return originalClick.call(this);
        };
      });
      await page.locator('#sanitize-ack').check();
      await page.getByRole('button', { name:'Create structural clean copy' }).click();
      await page.waitForFunction(() => (window.__setsSmokeDownload && window.__setsSmokeBlob) || (document.body?.innerText || '').includes('Could not rebuild this PDF'), null, { timeout:15_000 });
      const generated = await page.evaluate(async () => {
        const record = window.__setsSmokeDownload;
        const blob = window.__setsSmokeBlob;
        if (!record || !blob) return null;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return {
          filename:record.filename,
          size:bytes.length,
          prefix:String.fromCharCode(...bytes.slice(0, 5)),
          status:document.body?.innerText || '',
        };
      });
      if (!generated) failures.push(`PDF sanitiser did not create a blob output: ${(await page.locator('body').innerText()).slice(-500)}`);
      else {
        if (generated.filename !== 'smoke-structural-clean.pdf') failures.push(`unexpected sanitiser download name: ${generated.filename}`);
        if (generated.size < 100) failures.push(`PDF sanitiser output was unexpectedly small: ${generated.size} bytes`);
        if (generated.prefix !== '%PDF-') failures.push(`PDF sanitiser output did not start with %PDF- (got ${JSON.stringify(generated.prefix)})`);
        if (!generated.status.includes('rebuilt into a fresh PDF')) failures.push('PDF sanitiser did not report a successful rebuild.');
      }
    }

    if (networkRequests.length) failures.push(`network request(s): ${[...new Set(networkRequests)].join(', ')}`);
    if (failures.length) throw new Error(`${browserName} · ${relative}\n- ${failures.join('\n- ')}`);
    process.stdout.write(`✓ ${browserName.padEnd(8)} ${relative}\n`);
  } finally { await page.close(); }
}

const htmlFiles = await findHtml(distDir);
if (htmlFiles.length !== expectedHtmlFiles) throw new Error(`Expected ${expectedHtmlFiles} standalone HTML files in ${distDir}; found ${htmlFiles.length}.`);

const engines = [['chromium',chromium],['firefox',firefox],['webkit',webkit]];
for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless:true });
  try { for (const file of htmlFiles) await smokePage(browser, name, file); }
  finally { await browser.close(); }
}
console.log(`Browser smoke passed: ${htmlFiles.length} standalone files × ${engines.length} browser engines.`);

