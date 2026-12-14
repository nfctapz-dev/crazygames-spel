// A tiny web server for the tests, so the game is fetched over http as it is on the web.
// Opened as a file from disk, the test browser sometimes hands a reloaded page an empty localStorage (measured
// here: 11 of 100 reloads from disk, 0 of 100 over http). A test that reloads the page must not open it as a file.
//   const site = await require('./serve.js')(folder);   site.url is 'http://127.0.0.1:<port>/'
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml',
};
module.exports = function serve(folder) {
  const root = path.resolve(folder);
  const server = http.createServer((req, res) => {
    let rel = '/';
    try { rel = decodeURIComponent(req.url.split(/[?#]/)[0]); } catch (e) { /* a broken address gets the front page */ }
    const file = path.join(root, rel.endsWith('/') ? rel + 'index.html' : rel);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({
      url: 'http://127.0.0.1:' + server.address().port + '/',
      close: () => new Promise((done) => { if (server.closeAllConnections) server.closeAllConnections(); server.close(() => done()); }),
    }));
  });
};
