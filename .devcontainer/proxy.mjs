// One public port in front of the two tools: /yellow/* -> أصفر (7861), everything else -> أخضر (7860).
// The tunnel points here so both apps live behind a single URL.
import http from 'node:http';

const PORT = Number(process.env.PROXY_PORT || 7863);
const GREEN = {host: '127.0.0.1', port: Number(process.env.GREEN_PORT || 7860)};
const YELLOW = {host: '127.0.0.1', port: Number(process.env.YELLOW_PORT || 7861)};
const PREFIX = '/yellow';

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let target = GREEN;
  let path = req.url;
  if (url.pathname === PREFIX || url.pathname.startsWith(PREFIX + '/')) {
    if (url.pathname === PREFIX) {
      // the app's own links are relative, so the page needs the trailing slash
      res.writeHead(301, {Location: PREFIX + '/' + (url.search || '')});
      return res.end();
    }
    target = YELLOW;
    path = req.url.slice(PREFIX.length) || '/';
  }
  const headers = {...req.headers, host: target.host + ':' + target.port};
  const up = http.request({host: target.host, port: target.port, method: req.method, path, headers}, (upRes) => {
    res.writeHead(upRes.statusCode || 502, upRes.headers);
    upRes.pipe(res);
  });
  up.on('error', (e) => {
    if (!res.headersSent) res.writeHead(502, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('bad gateway: ' + e.message);
  });
  req.pipe(up);
});
server.listen(PORT, '0.0.0.0', () => console.log('proxy on ' + PORT + ' -> green:' + GREEN.port + ' yellow:' + YELLOW.port));
