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

test('every tool has distinctive, usable, visible instructions and bounded search metadata', () => {
  const names = new Set(), titles = new Set(), summaries = new Set();
  for (const tool of TOOLS) {
    assert.ok(tool.name && !names.has(tool.name), tool.id);
    assert.ok(!titles.has(tool.title) && (tool.title + ' | Sets').length <= 60, tool.id);
    assert.ok(!summaries.has(tool.description) && tool.description.length >= 70 && tool.description.length <= 160, tool.id);
    names.add(tool.name); titles.add(tool.title); summaries.add(tool.description);
    assert.equal(tool.steps.length, 3);
    assert.ok(tool.intro.length >= 85 && tool.limits.length >= 80, tool.id);
    const html = hostedSeo(template, tool);
    assert.match(html, /id="sets-guide"/);
    assert.match(html, /<h2>How to use it<\/h2>/);
    assert.match(html, /<h2>What to check<\/h2>/);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    for (const id of tool.related) {
      assert.ok(id !== tool.id && TOOLS.some(t => t.id === id), id);
      assert.ok(html.includes('../' + id + '/'));
    }
  }
});
