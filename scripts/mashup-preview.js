#!/usr/bin/env node
// Makes a private test page from the packed build: no SDK script and the fonts inside the stylesheet,
// so the page needs nothing from outside. Usage: scripts/build-mashup.sh && node scripts/mashup-preview.js <out dir>
const fs = require('fs'), path = require('path');
const src = path.resolve(__dirname, '../dist/mashup-alchemy'), out = path.resolve(process.argv[2] || 'dist/mashup-alchemy-preview');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'css'), { recursive: true });

let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.replace(/<script src="https:[^"]*"><\/script>\n?/, '');
const about = 'Mashup Alchemy is a playable combining puzzle game. You drag or tap two things together to discover new ones, starting from water, fire, earth and air, with more than 1,500 things to find and endless mashups when no recipe exists. Dark starry board with white word chips and emoji, a list of everything found, wishes, hints, ranks and an album. Also called an alchemy, crafting or merge-and-discover game.';
html = html.replace('</title>\n', '</title>\n<meta name="claude:search" content="' + about + '">\n');
if (/sdk\.crazygames/.test(html) || !/claude:search/.test(html)) throw new Error('index.html was not rewritten as expected');
fs.writeFileSync(path.join(out, 'index.html'), html);

let css = fs.readFileSync(path.join(src, 'css/style.css'), 'utf8'), fonts = 0;
css = css.replace(/url\(\.\.\/fonts\/([^)]+\.woff2)\)/g, (m, f) => { fonts++; return 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(src, 'fonts', f)).toString('base64') + ')'; });
if (/url\(\.\.\//.test(css)) throw new Error('a file is still loaded from outside the stylesheet');
fs.writeFileSync(path.join(out, 'css/style.css'), css);
fs.copyFileSync(path.join(src, 'game.js'), path.join(out, 'game.js'));
console.log(out + ': ' + fonts + ' fonts inlined, ' + ['index.html', 'css/style.css', 'game.js'].map((f) => f + ' ' + Math.round(fs.statSync(path.join(out, f)).size / 1024) + ' KB').join(', '));
