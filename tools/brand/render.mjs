// Renderiza un SVG a PNG con Chrome sin interfaz (fondo transparente).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const [,, svgPath, pngPath, w, h] = process.argv;
const svg = readFileSync(svgPath, 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'r-'));
const html = join(dir, 'p.html');
writeFileSync(html, `<!doctype html><html><head><style>html,body{margin:0;background:transparent}img{display:block;width:${w}px;height:${h}px}</style></head><body><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`);
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(dir,'u')}`,
  '--default-background-color=00000000', `--window-size=${w},${h}`, `--screenshot=${resolve(pngPath)}`, 'file:///' + html.replace(/\\/g, '/')],
  { stdio: 'ignore' });
