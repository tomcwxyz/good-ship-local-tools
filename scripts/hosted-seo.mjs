import { TOOLS } from '../src/tools.js';

const BASE = 'https://good-ship.co.uk/sets/';
const title = 'Sets — free, private browser tools | The Good Ship';
const description = 'Free, local-first tools for PDF and document work, redaction, image conversion, CSV cleaning, metadata removal and accessibility. No file uploads or accounts.';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const urlFor = tool => tool ? BASE + 'tools/' + tool.id + '/' : BASE;

// The hosted HTML describes the same tool as the browser application. No external
// assets are loaded here and no user data is processed by this build-time module.
export function hostedSeo(html, tool) {
  const pageTitle = tool ? tool.name + ' — free browser tool | Sets' : title;
  const summary = tool ? tool.blurb + ' Runs locally in your browser; no file uploads.' : description;
  const url = urlFor(tool);
  const icon = tool ? '../../sets-favicon.png' : './sets-favicon.png';
  const meta = [
    '<meta name="description" content="' + escape(summary) + '">',
    '<link rel="canonical" href="' + url + '">',
    '<link rel="icon" type="image/png" sizes="96x96" href="' + icon + '">',
    '<meta name="robots" content="index,follow">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="The Good Ship">',
    '<meta property="og:locale" content="en_GB">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:title" content="' + escape(pageTitle) + '">',
    '<meta property="og:description" content="' + escape(summary) + '">',
    '<meta name="twitter:card" content="summary">',
    '<meta name="twitter:title" content="' + escape(pageTitle) + '">',
    '<meta name="twitter:description" content="' + escape(summary) + '">',
  ].join('\n  ');
  const content = tool
    ? '<a href="../../">All Sets tools</a><h1>' + escape(tool.name) + '</h1><p>' + escape(summary) + '</p><p>Enable JavaScript to use this tool.</p>'
    : '<h1>Sets: small, private tools for repeatable work</h1><p>' + escape(description) + '</p><ul>' + TOOLS.map(t => '<li><a href="./tools/' + t.id + '/">' + escape(t.name) + '</a> — ' + escape(t.blurb) + '</li>').join('') + '</ul>';
  return html
    .replace(/<html lang="en">/, '<html lang="en-GB" data-sets-hosted>')
    .replace(/<title>[^<]*<\/title>/, '<title>' + escape(pageTitle) + '</title>\n  ' + meta)
    .replace('<body>', '<body>\n<main class="gs-wrap" id="sets-static">' + content + '</main>');
}

export function hostedSitemap() {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [undefined, ...TOOLS].map(tool => '  <url><loc>' + urlFor(tool) + '</loc></url>').join('\n') +
    '\n</urlset>\n';
}
