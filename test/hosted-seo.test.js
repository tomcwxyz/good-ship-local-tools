import test from 'node:test';
import assert from 'node:assert/strict';
import { hostedSeo, hostedSitemap } from '../scripts/hosted-seo.mjs';
import { TOOLS } from '../src/tools.js';
const template = '<html lang="en"><head><title>Old</title></head><body></body></html>';
test('launcher exposes real links in initial HTML, with canonical URL', () => {
  const html = hostedSeo(template);
  assert.match(html, /https:\/\/good-ship\.co\.uk\/sets\/"/);
  for (const tool of TOOLS) assert.ok(html.includes('./tools/' + tool.id + '/'));
  assert.ok(html.includes('data-sets-hosted'));
});
test('all tools have their own canonical, title, description and favicon', () => {
  const urls = new Set();
  for (const tool of TOOLS) {
    const url = 'https://good-ship.co.uk/sets/tools/' + tool.id + '/';
    const html = hostedSeo(template, tool);
    assert.ok(html.includes('href="' + url + '"'));
    assert.ok(html.includes('name="description"'));
    assert.ok(html.includes('../../sets-favicon.png'));
    assert.ok(html.includes('id="sets-static"'));
    urls.add(url);
  }
  assert.equal(urls.size, TOOLS.length);
  for (const url of urls) assert.ok(hostedSitemap().includes('<loc>' + url + '</loc>'));
});
