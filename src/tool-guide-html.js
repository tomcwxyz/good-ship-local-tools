import { TOOLS } from './tools.js';

export const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export function toolGuideHtml(tool, { related = true } = {}) {
  const links = related ? tool.related.map(id => {
    const other = TOOLS.find(t => t.id === id);
    if (!other) throw new Error('Unknown related Sets tool: ' + id);
    return '<li><a href="../' + other.id + '/">' + escapeHtml(other.name) + '</a></li>';
  }).join('') : '';
  return '<section class="gs-tool-guide" id="sets-guide" aria-label="About this tool">' +
    '<h2>What this tool does</h2><p>' + escapeHtml(tool.intro) + '</p>' +
    '<h2>How to use it</h2><ol>' + tool.steps.map(step => '<li>' + escapeHtml(step) + '</li>').join('') + '</ol>' +
    '<h2>What to check</h2><p>' + escapeHtml(tool.limits) + '</p>' +
    (links ? '<h2>Related tools</h2><ul>' + links + '</ul>' : '') + '</section>';
}
