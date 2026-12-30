// Local server: serves the page and runs the chat relay.
const http = require('http');
const fs = require('fs');
const path = require('path');
const attachRelay = require('./relay.js');

const files = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
};

const server = http.createServer((req, res) => {
  const file = files[req.url.split('?')[0]];
  if (!file) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {
    'Content-Type': file[1] + '; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
  });
  fs.createReadStream(path.join(__dirname, 'public', file[0])).pipe(res);
});

attachRelay(server);

server.listen(process.env.PORT || 3000, () => console.log('Open http://localhost:' + (process.env.PORT || 3000)));
